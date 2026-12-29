-- Görevleri, eski kayıtlar dahil, Türkiye saatine göre gruplandır.
alter table public.care_tasks add column category text not null default 'other'
 check(category in ('food','walk','bath','grooming','medicine','other'));
grant insert(category),update(category) on public.care_tasks to authenticated;
create table public.care_members (
 id uuid primary key default gen_random_uuid(),
 pet_id uuid not null references public.pets on delete cascade,
 member_id uuid not null references public.profiles on delete cascade,
 active boolean not null default false,
 created_at timestamptz not null default now(),
 unique(pet_id,member_id)
);
create index care_member_lookup on public.care_members(member_id,active);
alter table public.care_members enable row level security;
revoke all on public.care_members from public,anon,authenticated;
grant select,insert(pet_id,member_id),update(active),delete on public.care_members to authenticated;
create policy family_view on public.care_members for select to authenticated using(
 member_id=(select auth.uid()) or private.owns_pet(pet_id));
create policy family_invite on public.care_members for insert to authenticated with check(
 private.owns_pet(pet_id) and member_id<>(select auth.uid()) and private.social_allowed(member_id) and not active);
create policy family_accept on public.care_members for update to authenticated using(
 member_id=(select auth.uid()) and not active) with check(member_id=(select auth.uid()) and active);
create policy family_leave on public.care_members for delete to authenticated using(
 member_id=(select auth.uid()) or private.owns_pet(pet_id));
create policy family_tasks on public.care_tasks for select to authenticated using(
 exists(select 1 from public.care_members c where c.pet_id=care_tasks.pet_id and c.member_id=(select auth.uid()) and c.active));

-- Aile üyesine pets veya profiles için yeni SELECT izni verilmez.
create function public.care_circle() returns table(
 id uuid,pet_id uuid,pet_name text,own boolean,other_name text,active boolean)
language sql stable security definer set search_path='' as $$
 select c.id,c.pet_id,p.name,p.owner_id=auth.uid(),u.display_name,c.active
 from public.care_members c join public.pets p on p.id=c.pet_id
 join public.profiles u on u.id=case when c.member_id=auth.uid() then p.owner_id else c.member_id end
 where auth.uid() in (c.member_id,p.owner_id) order by c.created_at desc
$$;
create function private.care_notice() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' then
 insert into public.notifications(recipient_id,kind,body) values(new.member_id,'care','Ortak bakım davetin var. Aile bölümünden yanıtlayabilirsin.');
 else
 insert into public.notifications(recipient_id,kind,body) select owner_id,'care','Ortak bakım davetin kabul edildi.' from public.pets where id=new.pet_id;
 end if;
 return null;
end;
$$;
create trigger care_notice after insert or update on public.care_members for each row execute function private.care_notice();
create function private.end_shared_care() returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from public.care_members c using public.pets p where c.pet_id=p.id and
 ((p.owner_id=new.blocker_id and c.member_id=new.target_id) or (p.owner_id=new.target_id and c.member_id=new.blocker_id));
 return null;
end;
$$;
create trigger end_shared_care after insert on public.social_blocks for each row execute function private.end_shared_care();

-- Aile üyeleri serbest UPDATE yapamaz. Salt tamamlama durumunu değiştirebilir.
create function public.set_care_done(task uuid,done boolean) returns boolean
language plpgsql security definer set search_path='' as $$
declare pet uuid;
begin
 select pet_id into pet from public.care_tasks where id=task;
 if pet is null or done is null then return false; end if;
 if not private.owns_pet(pet) then
 perform 1 from public.care_members c where c.member_id=auth.uid() and c.pet_id=pet and c.active for share;
 if not found then return false; end if;
 end if;
 update public.care_tasks set completed_at=case when done then now() end
 where id=task and (completed_at is null)=done;
 return found;
end;
$$;
create function public.care_month(p_pet uuid,p_month date) returns table(day date,total bigint,finished bigint)
language sql stable security invoker set search_path='' as $$
 select (due_at at time zone 'Europe/Istanbul')::date,count(*),count(completed_at)
 from public.care_tasks where pet_id=p_pet
 and due_at >= (p_month::timestamp at time zone 'Europe/Istanbul')
 and due_at < ((p_month + interval '1 month') at time zone 'Europe/Istanbul')
 group by 1 order by 1
$$;

-- Eski ekipman kategorisi korunur. Parasal değerler tam sayı kuruştur.
alter table public.expenses drop constraint expenses_category_check, drop constraint expenses_spent_on_check,
 add constraint expenses_category_check check(category in ('food','health','care','equipment','toy','other')),
 alter column spent_on set default (now() at time zone 'Europe/Istanbul')::date,
 add constraint expenses_spent_on_check check(isfinite(spent_on) and spent_on<=(now() at time zone 'Europe/Istanbul')::date);
create function public.expense_summary(p_pet uuid,p_month date)
returns table(month date,category text,kurus bigint) language sql stable security invoker set search_path='' as $$
 select date_trunc('month',e.spent_on::timestamp)::date,e.category,sum(e.amount_kurus)::bigint
 from public.expenses e where e.pet_id=p_pet and e.spent_on>=p_month-interval '5 months'
 and e.spent_on<p_month+interval '1 month' group by 1,2 order by 1,2
$$;
revoke all on function private.care_notice,private.end_shared_care,public.care_circle,public.set_care_done,public.care_month,public.expense_summary from public,anon,authenticated;
grant execute on function public.care_circle,public.set_care_done,public.care_month,public.expense_summary to authenticated;

-- İlan sahibi yalnızca yönetici onayıyla barınak rolü kazanmış bir hesap olabilir.
create function private.is_shelter(person uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles where id=person and role='shelter')
$$;
revoke all on function private.is_shelter from public;
grant execute on function private.is_shelter to anon,authenticated;
alter table public.volunteer_listings drop constraint volunteer_listings_kind_check,
 add constraint volunteer_listings_kind_check check(kind in ('volunteer','supplies','transport','foster','food','care')),
 add column shelter_name text not null default 'Hayvan barınağı';
alter policy volunteer_public on public.volunteer_listings using(status='open' and (ends_at is null or ends_at>now()) and private.is_shelter(author_id));
alter policy volunteer_mine on public.volunteer_listings using(author_id=(select auth.uid()) and private.is_shelter(author_id))
 with check(author_id=(select auth.uid()) and private.is_shelter(author_id));
revoke delete on public.volunteer_listings from authenticated;
create function private.shelter_signature() returns trigger language plpgsql security definer set search_path='' as $$
begin
 select display_name into new.shelter_name from public.profiles where id=new.author_id;
 return new;
end;
$$;
create trigger shelter_signature before insert or update on public.volunteer_listings for each row execute function private.shelter_signature();

create table public.volunteer_applications(
 id uuid primary key default gen_random_uuid(),
 listing_id uuid not null references public.volunteer_listings on delete cascade,
 applicant_id uuid not null default auth.uid() references public.profiles on delete cascade,
 message text not null check(length(btrim(message)) between 5 and 1200),
 applicant_name text not null default '',
 listing_title text not null default '',
 shelter_name text not null default '',
 status text not null default 'pending' check(status in ('pending','accepted','rejected','withdrawn')),
 created_at timestamptz not null default now(),
 unique(listing_id,applicant_id)
);
create index volunteer_by_applicant on public.volunteer_applications(applicant_id,created_at desc);
create index volunteer_by_listing on public.volunteer_applications(listing_id,created_at desc);
alter table public.volunteer_applications enable row level security;
revoke all on public.volunteer_applications from public,anon,authenticated;
grant select,insert(listing_id,message),update(status) on public.volunteer_applications to authenticated;
create policy volunteering_read on public.volunteer_applications for select to authenticated using(
 applicant_id=(select auth.uid()) or exists(select 1 from public.volunteer_listings l where l.id=listing_id and l.author_id=(select auth.uid())));
create policy volunteering_apply on public.volunteer_applications for insert to authenticated with check(
 applicant_id=(select auth.uid()) and status='pending' and exists(select 1 from public.volunteer_listings l
 where l.id=listing_id and l.author_id<>(select auth.uid()) and l.status='open' and (l.ends_at is null or l.ends_at>now()) and private.social_allowed(l.author_id)));
create policy volunteering_decide on public.volunteer_applications for update to authenticated using(
 (applicant_id=(select auth.uid()) and status in ('pending','accepted')) or
 (status='pending' and exists(select 1 from public.volunteer_listings l where l.id=listing_id and l.author_id=(select auth.uid()))))
 with check((applicant_id=(select auth.uid()) and status='withdrawn') or
 (status in ('accepted','rejected') and exists(select 1 from public.volunteer_listings l where l.id=listing_id and l.author_id=(select auth.uid()))));

-- Başvuru ile ilanı kapatma aynı satır kilidinde sıralanır.
create function private.volunteering_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare listing public.volunteer_listings;
begin
 select * into listing from public.volunteer_listings where id=new.listing_id for share;
 if tg_op='INSERT' then
 if new.applicant_id<>auth.uid() or listing.author_id=auth.uid() or not private.is_shelter(listing.author_id)
 or not private.social_allowed(listing.author_id) or listing.status<>'open' or listing.ends_at<=now()
 then raise exception 'Başvuruya kapalı' using errcode='42501'; end if;
 new.listing_title:=listing.title;
 new.shelter_name:=listing.shelter_name;
 select display_name into new.applicant_name from public.profiles where id=new.applicant_id;
 elsif new.status='accepted' and (listing.status<>'open' or listing.ends_at<=now() or not private.social_allowed(new.applicant_id)) then
 raise exception 'Başvuruya kapalı' using errcode='42501';
 end if;
 return new;
end;
$$;
create trigger volunteering_guard before insert or update on public.volunteer_applications for each row execute function private.volunteering_guard();
create function private.volunteering_notice() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status in ('pending','withdrawn') then
 insert into public.notifications(recipient_id,kind,body) select author_id,'system',
 case when new.status='pending' then 'Yardım ilanına yeni başvuru geldi.' else 'Bir gönüllü başvurusunu geri çekti.' end
 from public.volunteer_listings where id=new.listing_id;
 else
 insert into public.notifications(recipient_id,kind,body) values(new.applicant_id,'system',
 case when new.status='accepted' then 'Gönüllülük başvurun kabul edildi.' else 'Gönüllülük başvurun reddedildi.' end);
 end if;
 return null;
end;
$$;
create trigger volunteering_notice after insert or update on public.volunteer_applications for each row execute function private.volunteering_notice();
revoke all on function private.shelter_signature,private.volunteering_guard,private.volunteering_notice from public,anon,authenticated;
notify pgrst,'reload schema';
