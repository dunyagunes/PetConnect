-- Alıcının sildiği bir hatırlatma aynı zaman diliminde tekrar üretilmez.
create table private.reminder_receipts(
 recipient_id uuid not null references public.profiles on delete cascade,
 topic public.notification_topic not null check(topic in ('vaccination','task')),
 source_id uuid not null,
 due_at timestamptz not null,
 primary key(recipient_id,topic,source_id,due_at)
);
alter table private.reminder_receipts enable row level security;
revoke all on private.reminder_receipts from public,anon,authenticated;
create index receipts_expiry on private.reminder_receipts(due_at);
create index vaccination_schedule on public.vaccinations(next_due_on) where next_due_on is not null;
create index task_schedule on public.care_tasks(due_at) where completed_at is null;

-- Aşı tarihleri kullanıcının veya veterinerin girdiği takvimden gelir.
-- Bir gün önce ve aşı gününde tek bildirim. Görevlerde 60 dakika öncesinden
-- 60 dakika sonrasına kadar kontrol ederek kısa kesintileri telafi et.
create function private.run_reminders() returns integer
language plpgsql security definer set search_path='' as $$
declare today date:=(now() at time zone 'Europe/Istanbul')::date; sent integer;
begin
 delete from private.reminder_receipts where due_at<now()-interval '3 days';
 with candidates as materialized (
  select p.owner_id recipient,'vaccination'::public.notification_topic topic,v.id source_id,p.id pet_id,
    v.next_due_on::timestamp at time zone 'Europe/Istanbul' due_at,
    p.name||' için aşı takviminde '||to_char(v.next_due_on,'DD.MM.YYYY')||' tarihli bir kayıt var.' body
  from public.vaccinations v join public.pets p on p.id=v.pet_id
  where next_due_on between today and today+1
  union all
  select family.recipient,'task',t.id,p.id,t.due_at,
    p.name||' · '||t.title||' · '||to_char(t.due_at at time zone 'Europe/Istanbul','DD.MM.YYYY HH24:MI')||' TSİ'
  from public.care_tasks t join public.pets p on p.id=t.pet_id
  cross join lateral (
    select p.owner_id recipient union all
    select member_id from public.care_members m where m.pet_id=p.id and m.active
  ) family
  where t.completed_at is null and t.due_at between now()-interval '1 hour' and now()+interval '1 hour'
 ), claimed as (
  insert into private.reminder_receipts(recipient_id,topic,source_id,due_at)
  select recipient,topic,source_id,due_at from candidates c join public.profiles p on p.id=c.recipient
  where p.suspended_at is null
  order by recipient,topic,source_id,due_at
  on conflict do nothing returning *
 )
 insert into public.notifications(recipient_id,kind,topic,body,pet_id,due_day,vaccination_id,task_id)
 select c.recipient,'care',c.topic,c.body,c.pet_id,(c.due_at at time zone 'Europe/Istanbul')::date,
   case when c.topic='vaccination' then c.source_id end,case when c.topic='task' then c.source_id end
 from candidates c join claimed r on r.recipient_id=c.recipient and r.topic=c.topic
 and r.source_id=c.source_id and r.due_at=c.due_at;
 get diagnostics sent=row_count;
 return sent;
end;
$$;
revoke all on function private.run_reminders from public,anon,authenticated;

-- İzin geri alındığında aile üyesinin geçmiş görev metinlerini de kaldır.
create function private.clear_reminder() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='care_members' then
  delete from public.notifications where recipient_id=old.member_id and pet_id=old.pet_id and topic='task';
 elsif tg_table_name='vaccinations' then
  delete from public.notifications where vaccination_id=old.id;
 else
  delete from public.notifications where task_id=old.id;
 end if;
 return null;
end;
$$;
revoke all on function private.clear_reminder from public,anon,authenticated;
create trigger member_reminders after delete on public.care_members for each row execute function private.clear_reminder();
create trigger vaccination_reminders after update of next_due_on on public.vaccinations for each row
 when (old.next_due_on is distinct from new.next_due_on) execute function private.clear_reminder();
create trigger task_reminders after update of due_at,completed_at on public.care_tasks for each row
 when (old.due_at is distinct from new.due_at or new.completed_at is not null) execute function private.clear_reminder();

-- Yetkisi kaldırılan alıcının eşzamanlı bir taramadan kalan kaydı okumasını da önle.
create policy reminder_access on public.notifications as restrictive for select to authenticated using(
 (task_id is null or exists(select 1 from public.care_tasks t where t.id=task_id and t.completed_at is null))
 and (vaccination_id is null or private.owns_pet(pet_id))
);

do $$
begin
 if exists(select 1 from pg_available_extensions where name='pg_cron') then
  create extension if not exists pg_cron;
  perform cron.schedule('petconnect-reminders','*/5 * * * *','select private.run_reminders()');
 else
  raise warning 'pg_cron yok. Sunucuda scripts/reminders.sql dosyasını 5 dakikada bir çalıştırın.';
 end if;
end;
$$;
notify pgrst,'reload schema';
