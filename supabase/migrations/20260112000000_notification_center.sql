-- Her üye için varsayılan olarak tüm uygulama içi bildirimler açık.
create type public.notification_topic as enum (
 'message','application','result','sighting','appointment','vaccination','task',
 'comment','follow','like','family','volunteer','system'
);
create table public.notification_preferences(
 recipient_id uuid primary key default auth.uid() references public.profiles on delete cascade,
 muted public.notification_topic[] not null default '{}'
   check(cardinality(muted)<=13 and coalesce(array_ndims(muted),1)=1 and array_position(muted,null) is null),
 revision bigint not null default 0
);
alter table public.notification_preferences enable row level security;
revoke all on public.notification_preferences from public,anon,authenticated;
grant select,insert(recipient_id,muted),update(muted) on public.notification_preferences to authenticated;
create policy own_preferences on public.notification_preferences for all to authenticated
 using(recipient_id=(select auth.uid()) and (select public.account_active()))
 with check(recipient_id=(select auth.uid()) and (select public.account_active()));
alter publication supabase_realtime add table public.notification_preferences;

alter table public.notifications
 add column topic public.notification_topic,
 add column application_id uuid references public.adoption_applications on delete cascade,
 add column appointment_id uuid references public.appointments on delete cascade,
 add column for_vet boolean not null default false,
 add column volunteer_id uuid references public.volunteer_listings on delete cascade,
 add column pet_id uuid references public.pets on delete cascade,
 add column vaccination_id uuid references public.vaccinations on delete cascade,
 add column task_id uuid references public.care_tasks on delete cascade,
 add column due_day date;
-- Önceki kayıtlar için bilinmeyen kimlikleri tahmin etme. Yeni bağlantılar olayın kendisinden gelir.
update public.notifications set topic=(case
 when kind='care' then 'family'
 when kind='social' and social_post_id is null then 'follow'
 when kind='social' and body like '% gönderini beğendi.' then 'like'
 when kind='social' then 'comment'
 when kind='application' and body not like '% yeni bir başvuru geldi.' then 'result'
 else kind end)::public.notification_topic;
alter table public.notifications alter column topic set not null;
create index notices_topic on public.notifications(recipient_id,topic,created_at desc,id);
create index notices_application on public.notifications(application_id) where application_id is not null;
create index notices_visit on public.notifications(appointment_id) where appointment_id is not null;
create index notices_help on public.notifications(volunteer_id) where volunteer_id is not null;
create index notices_pet on public.notifications(pet_id) where pet_id is not null;
create index notices_vaccine on public.notifications(vaccination_id) where vaccination_id is not null;
create index notices_task on public.notifications(task_id) where task_id is not null;

-- Tercihi aynı işlem içinde denetle. Kaynak işlemini (örneğin mesajı) engelleme.
create function private.filter_notice() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.topic is null then
  new.topic:=case when new.kind='care' then 'family'::public.notification_topic else new.kind::public.notification_topic end;
 end if;
 if exists(select 1 from public.notification_preferences p
           where p.recipient_id=new.recipient_id and new.topic=any(p.muted)) then return null; end if;
 return new;
end;
$$;
create trigger filter_notice before insert on public.notifications for each row execute function private.filter_notice();
grant delete on public.notifications to authenticated;
create policy own_notice_delete on public.notifications for delete to authenticated using(recipient_id=(select auth.uid()));
-- DELETE olaylarına alıcı filtresi uygulanamadığından yalnız ilgili kullanıcıya sürüm sinyali ver.
create function private.notice_removed() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.notification_preferences(recipient_id,revision)
 select distinct n.recipient_id,1 from removed n join public.profiles p on p.id=n.recipient_id
 order by n.recipient_id on conflict(recipient_id) do update set revision=public.notification_preferences.revision+1;
 return null;
end;
$$;
create trigger notice_removed after delete on public.notifications referencing old table as removed
 for each statement execute function private.notice_removed();
revoke all on function private.notice_removed,private.filter_notice from public,anon,authenticated;

-- Saat farklarına ve Data API sayfa sınırına bağlı olmadan tek sorguda okundu yap.
create function public.read_notifications(p_id uuid default null) returns integer
language plpgsql security invoker set search_path='' as $$
declare changed integer;
begin
 if not public.account_active() then raise exception 'Yetki yok' using errcode='42501'; end if;
 update public.notifications set read_at=now()
 where recipient_id=auth.uid() and read_at is null and (p_id is null or id=p_id);
 get diagnostics changed=row_count;
 return changed;
end;
$$;
revoke all on function public.read_notifications from public,anon;
grant execute on function public.read_notifications to authenticated;

-- Tercih satırını ilk kayıt ve sonraki değişiklikler için tek işlemde yaz.
create function public.set_notification_preferences(p_muted public.notification_topic[]) returns void
language plpgsql security invoker set search_path='' as $$
begin
 if not public.account_active() then raise exception 'Yetki yok' using errcode='42501'; end if;
 insert into public.notification_preferences(recipient_id,muted) values(auth.uid(),p_muted)
 on conflict(recipient_id) do update set muted=excluded.muted;
end;
$$;
revoke all on function public.set_notification_preferences from public,anon;
grant execute on function public.set_notification_preferences to authenticated;

create or replace function private.adoption_result() returns trigger
language plpgsql security definer set search_path='' as $$
declare l public.adoption_listings;
begin
 select * into l from public.adoption_listings where id=new.listing_id;
 if tg_op='INSERT' then
  insert into public.notifications(recipient_id,kind,application_id,topic,body)
    values(l.owner_id,'application',new.id,'application',l.title||' ilanına yeni bir başvuru geldi.');
 elsif new.status in ('accepted','rejected') and old.status='pending' then
  insert into public.notifications(recipient_id,kind,application_id,topic,body)
    values(new.applicant_id,'application',new.id,'result',l.title||case new.status when 'accepted'
      then ' için başvurun kabul edildi.' else ' için başvurun olumsuz sonuçlandı.' end);
  if new.status='accepted' then
   update public.adoption_applications set status='rejected'
    where listing_id=new.listing_id and id<>new.id and status='pending';
  end if;
 end if;
 return new;
end;
$$;

create or replace function private.signal_calendar() returns trigger language plpgsql security definer set search_path='' as $$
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
   insert into public.notifications(recipient_id,kind,body,appointment_id,for_vet)
   values(recipient,'appointment',msg,new.id,recipient=vet);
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

create or replace function private.social_event() returns trigger language plpgsql security definer set search_path='' as $$
declare target uuid; actor uuid; recipient uuid; action_text text;
begin
 if tg_table_name='posts' then target:=new.id;
 elsif tg_table_name='follows' then
  actor:=new.follower_id; recipient:=new.following_id; action_text:=' seni takip etmeye başladı.';
 else
  target:=coalesce(new.post_id,old.post_id);
  if tg_op='INSERT' and target is not null then
   select author_id into recipient from public.posts where id=target;
   if tg_table_name='comments' then actor:=new.author_id;action_text:=' gönderine yorum yaptı.';
   else actor:=new.user_id;action_text:=' gönderini beğendi.'; end if;
  end if;
 end if;
 if target is not null and exists(select 1 from public.posts where id=target) then
  insert into public.social_versions(post_id,revision) values(target,1)
    on conflict(post_id) do update set revision=public.social_versions.revision+1;
 end if;
 if actor<>recipient then
  insert into public.notifications(recipient_id,kind,body,social_post_id,social_actor_id,topic)
    select recipient,'social',p.display_name||action_text,target,actor,
    (case tg_table_name when 'follows' then 'follow' when 'comments' then 'comment' else 'like' end)::public.notification_topic
    from public.profiles p where p.id=actor;
 end if;
 return null;
end;
$$;

create or replace function private.volunteering_notice() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status in ('pending','withdrawn') then
 insert into public.notifications(recipient_id,kind,topic,volunteer_id,body) select author_id,'system','volunteer',new.listing_id,
 case when new.status='pending' then 'Yardım ilanına yeni başvuru geldi.' else 'Bir gönüllü başvurusunu geri çekti.' end
 from public.volunteer_listings where id=new.listing_id;
 else
 insert into public.notifications(recipient_id,kind,topic,volunteer_id,body) values(new.applicant_id,'system','volunteer',null,
 case when new.status='accepted' then 'Gönüllülük başvurun kabul edildi.' else 'Gönüllülük başvurun reddedildi.' end);
 end if;
 return null;
end;
$$;

