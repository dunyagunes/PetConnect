-- Onay bekleyen kullanıcı "owner" kalır. Başvuru hiçbir zaman rol kaynağı değildir.
create table public.role_requests (
  id uuid primary key default gen_random_uuid(),
  applicant_id uuid not null default auth.uid() references public.profiles on delete cascade,
  requested_role public.app_role not null check(requested_role in ('veterinarian','shelter')),
  institution text not null check (length(btrim(institution)) between 2 and 120),
  reference_code text not null check (length(btrim(reference_code)) between 2 and 80),
  applicant_name text not null,
  applicant_email text not null,
  status text not null default 'pending' check(status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles on delete set null,
  check (reviewed_by is null or reviewed_by<>applicant_id),
  check ((status='pending' and reviewed_at is null and reviewed_by is null)
     or (status<>'pending' and reviewed_at is not null))
);
create unique index role_requests_one_pending on public.role_requests(applicant_id) where status='pending';
create index role_requests_user on public.role_requests(applicant_id,created_at desc);
create index role_requests_queue on public.role_requests(status,created_at,id);
create index role_requests_reviewer on public.role_requests(reviewed_by);

alter table public.role_requests enable row level security;
revoke all on public.role_requests from public,anon,authenticated;
grant select,insert(requested_role,institution,reference_code),update(status)
  on public.role_requests to authenticated;
create policy request_read on public.role_requests for select to authenticated
  using(applicant_id=(select auth.uid()) or (select private.is_admin()));
create policy request_create on public.role_requests for insert to authenticated
  with check(applicant_id=(select auth.uid()) and status='pending'
    and requested_role in ('veterinarian','shelter') and exists(
      select 1 from public.profiles where id=(select auth.uid()) and role='owner'));
create policy request_decide on public.role_requests for update to authenticated
  using((select private.is_admin()) and applicant_id<>(select auth.uid()) and status='pending')
  with check((select private.is_admin()) and applicant_id<>(select auth.uid())
    and reviewed_by=(select auth.uid()) and status in ('approved','rejected'));

-- Ad ve e-posta kullanıcı tarafından gönderilemez. Yalnızca doğrulanmış hesap başvurabilir.
create function private.identify_request() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  select p.display_name, u.email into new.applicant_name,new.applicant_email
  from public.profiles p join auth.users u on u.id=p.id
  where p.id=new.applicant_id and p.role='owner' and u.email_confirmed_at is not null
  for update of p;
  if not found or new.applicant_email is null then
    raise exception 'Doğrulanmış bir hayvan sahibi hesabı gerekli' using errcode='42501';
  end if;
  return new;
end;
$$;
create trigger identify_request before insert on public.role_requests
  for each row execute function private.identify_request();

-- Sadece ilk doğrulama. Metadata güncellemeleri yeni başvuru veya rol değişikliği oluşturmaz.
create function private.request_on_confirmation() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  requested text := new.raw_user_meta_data->>'requested_role';
  organization text := btrim(new.raw_user_meta_data->>'institution');
  code text := btrim(new.raw_user_meta_data->>'reference_code');
begin
  if new.email_confirmed_at is null or new.email is null then return new; end if;
  if tg_op='UPDATE' and old.email_confirmed_at is not null then return new; end if;
  if requested in ('veterinarian','shelter') and length(organization) between 2 and 120
       and length(code) between 2 and 80 and exists(
       select 1 from public.profiles where id=new.id and role='owner') then
    insert into public.role_requests(applicant_id,requested_role,institution,reference_code)
      values(new.id,requested::public.app_role,organization,code)
      on conflict (applicant_id) where status='pending' do nothing;
  end if;
  return new;
end;
$$;
-- INSERT sırasında on_auth_user_created tetikleyicisinden sonra çalışır.
create trigger request_on_confirmation after insert or update of email_confirmed_at on auth.users
  for each row execute function private.request_on_confirmation();

-- Karar, rol ve bildirim tek işlemde kaydedilir. Hedef ve rol ilk talepten okunur.
create function private.review_request() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if not private.is_admin() or auth.uid()=old.applicant_id or old.status<>'pending'
    or new.status not in ('approved','rejected')
    or old.requested_role not in ('veterinarian','shelter') then
    raise exception 'Bu başvuru için karar verilemez' using errcode='42501';
  end if;
  new.reviewed_by:=auth.uid();
  new.reviewed_at:=now();
  if new.status='approved' then
    update public.profiles p set role=old.requested_role from auth.users u
      where p.id=old.applicant_id and u.id=p.id and p.role='owner'
        and u.email_confirmed_at is not null and u.email=old.applicant_email;
    if not found then
      raise exception 'Hesap bilgileri değişti, yeni başvuru gerekli' using errcode='42501';
    end if;
  end if;
  insert into public.notifications(recipient_id,kind,body)
  values(old.applicant_id,'system',case when new.status='approved' then 'Hesap türü başvurun onaylandı.'
    else 'Hesap türü başvurun reddedildi. Bilgilerini kontrol edip tekrar başvurabilirsin.' end);
  return new;
end;
$$;
create trigger review_request before update of status on public.role_requests
  for each row execute function private.review_request();
revoke all on function private.request_on_confirmation(),private.review_request(),private.identify_request()
  from public,anon,authenticated;
