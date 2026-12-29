-- Haftalık çalışma planı, o tarihte gerçekten yayımlanan saatlerden ayrıdır.
alter table public.veterinarians add column biography text check(length(biography)<=1200),
 add column published boolean not null default false;
alter table public.availability_slots add column is_open boolean not null default true;
create table public.vet_hours(
 veterinarian_id uuid not null default auth.uid() references public.veterinarians on delete cascade,
 weekday smallint not null check(weekday between 1 and 7),
 opens time not null, closes time not null, check(closes>opens),
 primary key(veterinarian_id,weekday)
);
alter table public.vet_hours enable row level security;
revoke all on public.vet_hours from public,anon,authenticated;
grant select on public.vet_hours to authenticated;
create policy hours_owner on public.vet_hours for select to authenticated using(veterinarian_id=auth.uid() and private.active_vet(auth.uid()));

create function public.configure_vet(p_name text,p_specialty text,p_bio text,p_published boolean,p_hours jsonb)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not private.active_vet(auth.uid()) then raise exception 'Yetkisiz' using errcode='42501'; end if;
 update public.veterinarians set public_name=btrim(p_name),specialty=nullif(btrim(p_specialty),''),
 biography=nullif(btrim(p_bio),''),published=p_published where profile_id=auth.uid();
 delete from public.vet_hours where veterinarian_id=auth.uid();
 insert into public.vet_hours(veterinarian_id,weekday,opens,closes)
 select auth.uid(),h.weekday,h.opens,h.closes from jsonb_to_recordset(p_hours) as h(weekday smallint,opens time,closes time);
end;
$$;

-- Hekimin zaman aralıkları GiST kısıtı ile çakışamaz. Her saat tek rezervasyon taşır.
alter table public.appointments drop constraint appointments_status_check,
 add constraint appointments_status_check check(status in ('requested','confirmed','cancelled','rejected','completed')),
 add column visit_span tstzrange;
-- Eski durum tetikleyicisi aynı durumla yapılan toplu güncellemeleri reddeder.
-- Migration işleminin tablo kilidi altında yalnız geri doldurma boyunca durdurulur.
alter table public.appointments disable trigger appointment_transition;
update public.appointments a set visit_span=tstzrange(s.starts_at,s.ends_at,'[)')
 from public.availability_slots s where s.id=a.slot_id;
alter table public.appointments enable trigger appointment_transition;
alter table public.appointments alter column visit_span set not null,
 add constraint pet_no_simultaneous_visits exclude using gist(pet_id with =,visit_span with &&)
 where(status in ('requested','confirmed'));
drop index public.one_booking_per_slot;
create unique index one_booking_per_slot on public.appointments(slot_id) where status in ('requested','confirmed','completed');
create or replace function private.slot_free(slot uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select not exists(select 1 from public.appointments where slot_id=slot and status in ('requested','confirmed','completed'));
$$;
create or replace function private.bookable(slot uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.availability_slots s where s.id=slot and s.is_open
 and s.starts_at>now() and s.veterinarian_id<>auth.uid()
 and private.active_vet(s.veterinarian_id) and private.slot_free(s.id));
$$;
alter policy slots_directory on public.availability_slots using(is_open and starts_at>now() and private.active_vet(veterinarian_id) and private.slot_free(id));

-- Aynı kilit kapatma ve talep işlemlerini sıraya alır. Saat ve hekim istemciden türetilmez.
create function private.reserve_visit() returns trigger language plpgsql security definer set search_path='' as $$
declare s public.availability_slots;
begin
 select * into s from public.availability_slots where id=new.slot_id for update;
 if not found or not s.is_open or s.starts_at<=clock_timestamp() or s.veterinarian_id=new.owner_id
 or not private.active_vet(s.veterinarian_id) or not private.slot_free(s.id) then
 raise exception 'Saat uygun değil' using errcode='42501'; end if;
 new.visit_span:=tstzrange(s.starts_at,s.ends_at,'[)');
 return new;
end;
$$;
create trigger reserve_visit before insert on public.appointments for each row execute function private.reserve_visit();

create or replace function private.appointment_transition() returns trigger
language plpgsql set search_path='' as $$
begin
 if old.owner_id=auth.uid() then
   if new.status<>old.status and not(new.status='cancelled' and
      (old.status='requested' or (old.status='confirmed' and lower(old.visit_span)>now()))) then
     raise exception 'Randevu iptal edilemedi' using errcode='42501'; end if;
   if new.share_health and not old.share_health and new.status not in ('requested','confirmed') then
     raise exception 'Geçersiz paylaşım' using errcode='42501'; end if;
 elsif not private.assigned_vet(old.slot_id) or new.share_health<>old.share_health or not(
   (old.status='requested' and new.status='rejected') or
   (old.status='requested' and new.status='confirmed' and lower(old.visit_span)>now()) or
   (old.status='confirmed' and new.status='completed' and lower(old.visit_span)<=now())
 ) then raise exception 'Geçersiz randevu geçişi' using errcode='42501';
 end if;
 if new.status in ('cancelled','rejected','completed') then new.share_health:=false; end if;
 return new;
end;
$$;

-- İptal geçmişi olan saatleri silmeden yayından kaldırmak ve yeniden açmak mümkündür.
create function public.set_slot_open(p_slot uuid,p_open boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.availability_slots where id=p_slot and veterinarian_id=auth.uid()
 and private.active_vet(auth.uid()) and starts_at>now() for update;
 if not found or not private.slot_free(p_slot) then raise exception 'Saat değiştirilemez' using errcode='42501'; end if;
 update public.availability_slots set is_open=p_open where id=p_slot;
end;
$$;

create table public.appointment_reviews(
 appointment_id uuid primary key references public.appointments on delete cascade,
 rating smallint not null check(rating between 1 and 5),
 body text not null check(length(btrim(body)) between 3 and 1000 and body !~ '(@|https?://|([0-9][[:space:]().+/-]*){7})'),
 created_at timestamptz not null default now()
);
alter table public.appointment_reviews enable row level security;
revoke all on public.appointment_reviews from public,anon,authenticated;
grant select,delete,insert(appointment_id,rating,body),update(rating,body) on public.appointment_reviews to authenticated;
create policy author_only on public.appointment_reviews for all to authenticated using(
 exists(select 1 from public.appointments a where a.id=appointment_id and a.owner_id=auth.uid() and a.status='completed')
) with check(exists(select 1 from public.appointments a where a.id=appointment_id and a.owner_id=auth.uid() and a.status='completed'));

-- Halka yalnız açık mesleki profil ve boş saatler. Klinik notları, üye ve randevu bilgileri çıkmaz.
create function private.visible_vet(vet uuid) returns boolean language sql stable security definer set search_path='' as $$
 select private.active_vet(vet) and exists(select 1 from public.veterinarians v where v.profile_id=vet and (auth.uid() is not null or v.published));
$$;
create function public.vet_directory(p_id uuid default null, q text default '',province text default '')
returns table(id uuid,full_name text,specialty text,biography text,clinic text,city text,address text,phone text,
 stars numeric,reviews bigint,next_free timestamptz,hours jsonb)
language sql stable security definer set search_path='' as $$
 select v.profile_id,v.public_name,v.specialty,v.biography,c.name,c.city,c.address,c.phone,r.stars,r.total,
 (select min(s.starts_at) from public.availability_slots s where s.veterinarian_id=v.profile_id and s.starts_at>now() and s.is_open and private.slot_free(s.id)),
 coalesce((select jsonb_agg(jsonb_build_object('day',h.weekday,'start',to_char(h.opens,'HH24:MI'),'end',to_char(h.closes,'HH24:MI')) order by h.weekday) from public.vet_hours h where h.veterinarian_id=v.profile_id),'[]'::jsonb)
 from public.veterinarians v join public.clinics c on c.id=v.clinic_id
 cross join lateral(select round(avg(t.rating),1) stars,count(*) total from public.appointment_reviews t
 join public.appointments a on a.id=t.appointment_id join public.availability_slots s on s.id=a.slot_id
 where s.veterinarian_id=v.profile_id) r
 where (p_id is null or v.profile_id=p_id) and private.visible_vet(v.profile_id)
 and strpos(lower(translate(c.city,'İIÇĞÖŞÜçğıöşü','iicgosucgiosu')),lower(translate(province,'İIÇĞÖŞÜçğıöşü','iicgosucgiosu')))>0
 and strpos(lower(translate(concat_ws(' ',v.public_name,v.specialty,c.name,c.city),'İIÇĞÖŞÜçğıöşü','iicgosucgiosu')),lower(translate(q,'İIÇĞÖŞÜçğıöşü','iicgosucgiosu')))>0
 order by 11 nulls last, v.public_name,v.profile_id;
$$;
create function public.free_times(p_vet uuid,p_day date)
returns table(id uuid,starts_at timestamptz,ends_at timestamptz)
language sql stable security definer set search_path='' as $$
 select s.id,s.starts_at,s.ends_at from public.availability_slots s
 where s.veterinarian_id=p_vet and private.visible_vet(p_vet) and s.is_open and s.starts_at>now() and private.slot_free(s.id)
 and s.starts_at>=p_day::timestamp at time zone 'Europe/Istanbul'
 and s.starts_at<(p_day+7)::timestamp at time zone 'Europe/Istanbul' order by s.starts_at;
$$;
create function public.vet_feedback(p_vet uuid) returns table(rating smallint,body text,created_at timestamptz)
language sql stable security definer set search_path='' as $$
 select r.rating,r.body,r.created_at from public.appointment_reviews r join public.appointments a on a.id=r.appointment_id
 join public.availability_slots s on a.slot_id=s.id where s.veterinarian_id=p_vet and private.visible_vet(p_vet)
 order by r.created_at desc,r.appointment_id;
$$;
-- Her satırın kapsamı oturumdan gelir. Hekim hasta adını ve türünü görür, özel profil RLS ile korunur.
create function public.my_visits(as_vet boolean default false,from_day date default null,until_day date default null,stage text default '')
returns table(id uuid,slot_id uuid,starts_at timestamptz,ends_at timestamptz,status text,reason text,share_health boolean,
 pet_id uuid,pet_name text,species text,vet_id uuid,vet_name text,clinic text,city text,address text,can_read boolean,rating smallint,review text)
language sql stable security definer set search_path='' as $$
 select a.id,s.id,s.starts_at,s.ends_at,a.status,a.reason,a.share_health,p.id,p.name,p.species,v.profile_id,v.public_name,c.name,c.city,c.address,
 (as_vet and private.health_access(p.id)),r.rating,r.body
 from public.appointments a join public.availability_slots s on s.id=a.slot_id
 join public.veterinarians v on v.profile_id=s.veterinarian_id join public.clinics c on c.id=v.clinic_id
 join public.pets p on p.id=a.pet_id left join public.appointment_reviews r on r.appointment_id=a.id and not as_vet
 where ((not as_vet and a.owner_id=auth.uid()) or (as_vet and s.veterinarian_id=auth.uid() and private.active_vet(auth.uid())))
 and (from_day is null or s.starts_at>=from_day::timestamp at time zone 'Europe/Istanbul')
 and (until_day is null or s.starts_at<until_day::timestamp at time zone 'Europe/Istanbul')
 and (stage='' or a.status=stage or (stage='active' and a.status in ('requested','confirmed')))
 order by case when stage in ('active','requested','confirmed') or from_day is not null then s.starts_at end asc,s.starts_at desc,a.created_at desc,a.id;
$$;

create function public.vets_for_admin() returns table(id uuid,display_name text)
language sql stable security definer set search_path='' as $$
 select p.id,p.display_name from public.profiles p where private.is_admin() and p.role='veterinarian' order by p.display_name,p.id;
$$;
revoke all on function public.vet_directory,public.vet_feedback,public.free_times,public.configure_vet,public.my_visits,public.set_slot_open,public.vets_for_admin from public,anon,authenticated;
grant execute on function public.vet_directory,public.vet_feedback,public.free_times to anon,authenticated;
grant execute on function public.configure_vet,public.my_visits,public.set_slot_open,public.vets_for_admin to authenticated;

-- Müsaitlik değiştiğinde ziyaretçiye yalnız sürüm bilgisi gider. Randevular ayrıca RLS ile korunur.
create table public.vet_calendar_versions(
 vet_id uuid primary key references public.veterinarians on delete cascade,
 revision bigint not null default 0
);
alter table public.vet_calendar_versions enable row level security;
revoke all on public.vet_calendar_versions from public,anon,authenticated;
grant select on public.vet_calendar_versions to anon,authenticated;
grant execute on function private.visible_vet to anon,authenticated;
create policy visible_calendar on public.vet_calendar_versions for select to anon,authenticated
 using(private.visible_vet(vet_id));
insert into public.vet_calendar_versions(vet_id) select profile_id from public.veterinarians;
create function private.signal_calendar() returns trigger language plpgsql security definer set search_path='' as $$
declare vet uuid; affected_slot uuid; recipient uuid; msg text;
begin
 if tg_table_name='veterinarians' then vet:=new.profile_id;
 elsif tg_table_name='availability_slots' then vet:=coalesce(new.veterinarian_id,old.veterinarian_id);
 elsif tg_table_name='appointments' then
  affected_slot:=coalesce(new.slot_id,old.slot_id);
  select veterinarian_id into vet from public.availability_slots where id=affected_slot;
  if tg_op='INSERT' or (tg_op='UPDATE' and new.status<>old.status) then
   recipient:=case when new.status in ('requested','cancelled') then vet else new.owner_id end;
   msg:=case new.status when 'requested' then 'Yeni bir randevu talebin var.'
    when 'confirmed' then 'Randevun onaylandı.' when 'completed' then 'Randevun tamamlandı. Deneyimini değerlendirebilirsin.'
    when 'cancelled' then 'Randevu hayvan sahibi tarafından iptal edildi.' when 'rejected' then 'Randevu talebin reddedildi.' end;
   insert into public.notifications(recipient_id,kind,body) values(recipient,'appointment',msg);
  end if;
 else
  select s.veterinarian_id into vet from public.appointments a join public.availability_slots s on s.id=a.slot_id
  where a.id=coalesce(new.appointment_id,old.appointment_id);
 end if;
 if vet is not null and exists(select 1 from public.veterinarians where profile_id=vet) then
  insert into public.vet_calendar_versions(vet_id,revision) values(vet,1)
   on conflict(vet_id) do update set revision=public.vet_calendar_versions.revision+1;
 end if;
 return null;
end;
$$;
create trigger schedule_profile after insert or update on public.veterinarians for each row execute function private.signal_calendar();
create trigger schedule_slots after insert or delete or update on public.availability_slots for each row execute function private.signal_calendar();
create trigger schedule_appointments after insert or delete or update on public.appointments for each row execute function private.signal_calendar();
create trigger schedule_reviews after insert or delete or update on public.appointment_reviews for each row execute function private.signal_calendar();
revoke all on function private.signal_calendar,private.reserve_visit from public,anon,authenticated;
alter publication supabase_realtime add table public.appointments,public.vet_calendar_versions;
notify pgrst,'reload schema';
