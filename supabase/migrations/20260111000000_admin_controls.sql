-- Askı, uygulama hesabının tüm oturumlarına uygulanır. Auth şemasına yazılmaz.
alter table public.profiles add column suspended_at timestamptz,
 add constraint protect_admin check(role<>'admin' or suspended_at is null);
create index profiles_admin_list on public.profiles(role,created_at desc,id);
create function public.account_active() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles where id=auth.uid() and suspended_at is null)
$$;
create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles where id=auth.uid() and role='admin' and suspended_at is null)
$$;
revoke all on function public.account_active from public,anon;
grant execute on function public.account_active to authenticated;

-- Mevcut izinler korunur. Restrictive politika izin veren diğer tüm politikalarla AND edilir.
do $$
declare t record;
begin
 for t in select schemaname,tablename from pg_tables where
 (schemaname='public' and rowsecurity) or (schemaname='storage' and tablename='objects')
 or (schemaname='realtime' and tablename='messages') loop
 execute format('create policy require_active_user on %I.%I as restrictive for all to authenticated
 using ((select public.account_active())) with check ((select public.account_active()))',t.schemaname,t.tablename);
 end loop;
end $$;

-- Önceden var olan SECURITY DEFINER RPC'leri RLS'yi atlayabilir. Eski gövde
-- private şemasına alınır. Parametreler ve dönüş tipleri aynı kalır.
do $$
declare f record; args text; call_sql text; guard text;
begin
 for f in select p.oid,p.proname,p.pronargs,p.proretset,p.provolatile,p.prorettype,
 pg_get_function_arguments(p.oid) signature,pg_get_function_identity_arguments(p.oid) identity_args,
 pg_get_function_result(p.oid) result_type,has_function_privilege('anon',p.oid,'execute') open_access
 from pg_proc p where p.pronamespace='public'::regnamespace and p.prosecdef and p.proname in
 ('blocked_people','care_circle','chat_people','chat_rooms','community_queue','configure_vet','free_times',
 'mark_chat_read','my_visits','pet_identity','set_care_done','set_slot_open','shared_pets','social_feed',
 'social_profile','social_replies','vet_directory','vet_feedback','vets_for_admin') loop
 execute format('alter function public.%I(%s) set schema private',f.proname,f.identity_args);
 execute format('revoke all on function private.%I(%s) from public,anon,authenticated',f.proname,f.identity_args);
 select coalesce(string_agg('$'||i,',' order by i),'') into args from generate_series(1,f.pronargs) i;
 call_sql:=case when f.proretset then 'return query select * from '
 when f.prorettype='void'::regtype then 'perform ' else 'return ' end ||format('private.%I(%s);',f.proname,args);
 guard:=case when f.open_access then 'auth.uid() is not null and ' else '' end;
 execute format($q$create function public.%I(%s) returns %s language plpgsql %s security definer set search_path='' as $body$
 begin
 if %snot public.account_active() then raise exception 'Hesap etkin değil' using errcode='42501'; end if;
 %s
 end;$body$ $q$,f.proname,f.signature,f.result_type,case when f.provolatile='s' then 'stable' else 'volatile' end,guard,call_sql);
 execute format('revoke all on function public.%I(%s) from public,anon,authenticated',f.proname,f.identity_args);
 execute format('grant execute on function public.%I(%s) to authenticated%s',f.proname,f.identity_args,case when f.open_access then ',anon' else '' end);
 end loop;
end $$;

-- İlanın iş durumunu (sahiplendirildi, kavuştu vb.) değiştirmeden yayını durdur.
alter table public.adoption_listings add column moderated boolean not null default false;
alter table public.lost_found_listings add column moderated boolean not null default false;
alter table public.volunteer_listings add column moderated boolean not null default false;
alter policy adoption_public on public.adoption_listings using(status='open' and not moderated);
alter policy lost_public on public.lost_found_listings using(published and status in ('open','resolved') and not moderated);
alter policy volunteer_public on public.volunteer_listings using(status='open' and not moderated
 and (ends_at is null or ends_at>now()) and private.is_shelter(author_id));
create policy held_adoption on public.adoption_listings as restrictive for update to authenticated using(not moderated);
create policy held_lost on public.lost_found_listings as restrictive for update to authenticated using(not moderated);
create policy held_volunteer on public.volunteer_listings as restrictive for update to authenticated using(not moderated);

-- Yönetici kararı ve şikâyet kararı birbirinin etkisini kaldırmamalı.
alter table public.posts add column moderated boolean not null default false;
alter table public.comments add column moderated boolean not null default false;
create function private.keep_moderation() returns trigger language plpgsql set search_path='' as $$
begin
 if new.moderated then new.hidden:=true; end if;
 return new;
end;
$$;
create trigger keep_moderation before update of hidden,moderated on public.posts for each row execute function private.keep_moderation();
create trigger keep_moderation before update of hidden,moderated on public.comments for each row execute function private.keep_moderation();

create table public.admin_events(
 id uuid primary key default gen_random_uuid(), actor_id uuid not null, target_id uuid not null,
 kind text not null, operation text not null, prior text, result text not null,
 reason text not null check(length(reason) between 1 and 400),
 created_at timestamptz not null default clock_timestamp()
);
create index admin_event_time on public.admin_events(created_at desc,id);
create index admin_event_actor on public.admin_events(actor_id,created_at desc);
create index admin_event_target on public.admin_events(target_id,created_at desc);
alter table public.admin_events enable row level security;
revoke all on public.admin_events from public,anon,authenticated;
grant select on public.admin_events to authenticated;
create policy admins_read_events on public.admin_events for select to authenticated using((select private.is_admin()));

-- Doğrudan izinli eski API çağrıları dahil kararlar aynı işlemde günlüğe girer.
-- Mesaj, sağlık kaydı, başvuru belgesi ve içerik gövdesi günlüğe kopyalanmaz.
create function private.record_admin_event() returns trigger language plpgsql security definer set search_path='' as $$
declare before_state text; after_state text; op text; target uuid; note text;
begin
 if not private.is_admin() then return null; end if;
 if tg_table_name='veterinarians' then target:=new.profile_id; else target:=new.id; end if;
 if tg_table_name='profiles' then
  if old.suspended_at is not distinct from new.suspended_at then return null; end if;
  op:=case when new.suspended_at is null then 'resume' else 'suspend' end;
  before_state:=case when old.suspended_at is null then 'active' else 'suspended' end;
  after_state:=case when new.suspended_at is null then 'active' else 'suspended' end;
  update public.conversations set channel_key=gen_random_uuid() where target in(creator_id,recipient_id);
 elsif tg_table_name in ('role_requests','reports') then
  before_state:=old.status; after_state:=new.status; op:=new.status;
 elsif tg_table_name in ('clinics','veterinarians') then
  before_state:=case when tg_op='UPDATE' then case when old.active then 'active' else 'inactive' end end;
  after_state:=case when new.active then 'active' else 'inactive' end;
  op:=case when tg_op='INSERT' then 'create' else 'edit' end;
 else
  if old.moderated=new.moderated then return null; end if;
  before_state:=case when old.moderated then 'held' else 'visible' end;
  after_state:=case when new.moderated then 'held' else 'visible' end;
  op:=case when new.moderated then 'hide' else 'restore' end;
 end if;
 note:=coalesce(nullif(current_setting('petconnect.admin_note',true),''),'Yönetici işlemi');
 insert into public.admin_events(actor_id,target_id,kind,operation,prior,result,reason)
 values(auth.uid(),target,tg_table_name,op,before_state,after_state,note);
 return null;
end;
$$;
create trigger admin_audit after update of suspended_at on public.profiles for each row execute function private.record_admin_event();
create trigger admin_audit after update of status on public.role_requests for each row execute function private.record_admin_event();
create trigger admin_audit after update of status on public.reports for each row execute function private.record_admin_event();
create trigger admin_audit after insert or update on public.clinics for each row execute function private.record_admin_event();
create trigger admin_audit after insert or update on public.veterinarians for each row execute function private.record_admin_event();
do $$
declare t text;
begin
 foreach t in array array['adoption_listings','lost_found_listings','volunteer_listings','posts','comments'] loop
 execute format('create trigger admin_audit after update of moderated on public.%I for each row execute function private.record_admin_event()',t);
 end loop;
end $$;
revoke all on function private.keep_moderation,private.record_admin_event from public,anon,authenticated;

-- Güvenli durum geçişleri. İstemciden aktör veya rol alınmaz.
create function public.admin_decide(p_kind text,p_id uuid,p_action text,p_expected text,p_reason text)
returns boolean language plpgsql security definer set search_path='' as $$
declare affected uuid; is_hold boolean:=p_action='hide';
begin
 if not private.is_admin() then raise exception 'Yönetici yetkisi gerekli' using errcode='42501'; end if;
 if p_reason is null or length(btrim(p_reason)) not between 5 and 400 or p_expected is null then return false; end if;
 perform set_config('petconnect.admin_note',btrim(p_reason),true);
 if p_kind='profiles' and p_action in ('suspend','resume') then
  update public.profiles set suspended_at=case when p_action='suspend' then now() end
  where id=p_id and id<>auth.uid() and role<>'admin' and
   ((p_action='suspend' and p_expected='active' and suspended_at is null)
    or (p_action='resume' and p_expected='suspended' and suspended_at is not null)) returning id into affected;
 elsif p_kind='role_requests' and p_action in ('approved','rejected') and p_expected='pending' then
  update public.role_requests set status=p_action where id=p_id and status='pending' and applicant_id<>auth.uid()
   and exists(select 1 from public.profiles p where p.id=applicant_id and p.suspended_at is null) returning id into affected;
 elsif p_kind='reports' and p_action in ('reviewing','resolved','dismissed') and p_action<>p_expected then
  update public.reports set status=p_action,decided_by=auth.uid(),decided_at=now()
  where id=p_id and status=p_expected and (p_action<>'reviewing' or status='open') returning id into affected;
 elsif p_action in ('hide','restore') and (
    p_expected=(case when is_hold then 'visible' else 'held' end)
    or (p_kind='lost_found_listings' and p_expected='reunited' and is_hold)) then
  if p_kind='adoption_listings' then
   update public.adoption_listings set moderated=is_hold where id=p_id and status='open' and moderated<>is_hold returning id into affected;
  elsif p_kind='lost_found_listings' then
   update public.lost_found_listings set moderated=is_hold where id=p_id and published and moderated<>is_hold
    and (not is_hold or status=case when p_expected='reunited' then 'resolved' else 'open' end) returning id into affected;
  elsif p_kind='volunteer_listings' then
   update public.volunteer_listings set moderated=is_hold where id=p_id and moderated<>is_hold
    and (not is_hold or (status='open' and (ends_at is null or ends_at>now()) and private.is_shelter(author_id))) returning id into affected;
  elsif p_kind='posts' then
   update public.posts set moderated=is_hold,hidden=is_hold or exists(select 1 from public.reports where post_id=p_id and status='resolved')
   where id=p_id and visibility<>'private' and moderated<>is_hold and (not is_hold or not hidden) returning id into affected;
  elsif p_kind='comments' then
   update public.comments c set moderated=is_hold,hidden=is_hold or exists(select 1 from public.reports where comment_id=p_id and status='resolved')
   where c.id=p_id and c.moderated<>is_hold and (not is_hold or not c.hidden)
    and exists(select 1 from public.posts p where p.id=c.post_id and p.visibility<>'private') returning c.id into affected;
  end if;
 end if;
 perform set_config('petconnect.admin_note','',true);
 return affected is not null;
end;
$$;
revoke all on function public.admin_decide from public,anon;
grant execute on function public.admin_decide to authenticated;
notify pgrst,'reload schema';

-- Askı süresince yeni randevu ve barınak başvurusu alınamaz.
create or replace function private.is_shelter(person uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles where id=person and role='shelter' and suspended_at is null)
$$;
create or replace function private.active_vet(vet uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.veterinarians v join public.clinics c on c.id=v.clinic_id
 join public.profiles p on p.id=v.profile_id where v.profile_id=vet and p.role='veterinarian'
 and p.suspended_at is null and v.active and c.active)
$$;

-- İlan sahibinin de eski bir başvuru üzerinden denetimi aşmasını önle.
create function private.check_held_listing() returns trigger language plpgsql security definer set search_path='' as $$
declare held boolean;
begin
 if new.status<>'accepted' then return new; end if;
 if tg_table_name='adoption_applications' then
  select moderated into held from public.adoption_listings where id=new.listing_id for share;
 else
  select moderated into held from public.volunteer_listings where id=new.listing_id for share;
 end if;
 if held then raise exception 'İlan denetim nedeniyle kapalı' using errcode='42501'; end if;
 return new;
end;
$$;
revoke all on function private.check_held_listing from public,anon,authenticated;
create trigger admin_check_held before update of status on public.adoption_applications for each row execute function private.check_held_listing();
create trigger admin_check_held before update of status on public.volunteer_applications for each row execute function private.check_held_listing();
