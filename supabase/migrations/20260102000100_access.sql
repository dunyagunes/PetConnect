-- Yardımcı fonksiyonlar API şemalarının dışında. Kullanıcı kimliği yalnızca Auth'tan alınır.
revoke create on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create function private.is_admin() returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.profiles where id=auth.uid() and role='admin');
$$;

create function private.active_vet(vet uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.veterinarians v
    join public.clinics c on c.id=v.clinic_id
    join public.profiles p on p.id=v.profile_id
    where v.profile_id=vet and p.role='veterinarian' and v.active and c.active);
$$;

create function private.owns_pet(pet uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.pets where id=pet and owner_id=auth.uid());
$$;

create function private.assigned_vet(slot uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.availability_slots s where s.id=slot
    and s.veterinarian_id=auth.uid() and private.active_vet(s.veterinarian_id));
$$;

create function private.health_access(pet uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.appointments a
    join public.availability_slots s on s.id=a.slot_id
    where a.pet_id=pet and s.veterinarian_id=auth.uid() and private.active_vet(s.veterinarian_id)
      and a.share_health and a.status='confirmed'
      and now() >= s.starts_at - interval '24 hours' and now() < s.ends_at);
$$;

create function private.slot_free(slot uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select not exists(select 1 from public.appointments where slot_id=slot and status<>'cancelled');
$$;

-- Randevu INSERT ve saat SELECT politikalarının birbirini çağırmasını önler.
create function private.bookable(slot uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.availability_slots s where s.id=slot
    and s.starts_at>now() and s.veterinarian_id<>auth.uid()
    and private.active_vet(s.veterinarian_id) and private.slot_free(slot));
$$;

create function private.member_of(room uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.conversation_members where conversation_id=room and user_id=auth.uid());
$$;

-- Yalnızca bu migration'ın yardımcılarına izin ver. Başka fonksiyonlara varsayılan yetki verme.
do $$
declare f regprocedure;
begin
  foreach f in array array[
    'private.is_admin()'::regprocedure,'private.active_vet(uuid)'::regprocedure,
    'private.owns_pet(uuid)'::regprocedure,'private.assigned_vet(uuid)'::regprocedure,
    'private.health_access(uuid)'::regprocedure,'private.slot_free(uuid)'::regprocedure,
    'private.member_of(uuid)'::regprocedure,'private.bookable(uuid)'::regprocedure
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated',f);
    execute format('grant execute on function %s to authenticated',f);
  end loop;
end;
$$;

-- Sabit kimlik, sahiplik, tarih ve onay sütunları genel UPDATE/INSERT yetkisi almaz.
grant select, delete, insert(name,species,breed,sex,birth_date,microchip,photo_path),
  update(name,species,breed,sex,birth_date,microchip,photo_path) on public.pets to authenticated;
create policy pets_self on public.pets for all to authenticated
  using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));

grant select on public.adoption_listings,public.lost_found_listings,public.volunteer_listings to anon,authenticated;
grant delete,insert(pet_id,title,description,city,photo_path,status),
  update(title,description,city,photo_path,status) on public.adoption_listings to authenticated;
create policy adoption_public on public.adoption_listings for select to anon,authenticated using (status='open');
create policy adoption_mine on public.adoption_listings for all to authenticated
  using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()) and private.owns_pet(pet_id));

-- Sadece başvuru kararı ilanı 'adopted' yapabilir. Karar işlevi tablo sahibinin yetkisiyle çalışır.
create function private.listing_transition() returns trigger
language plpgsql set search_path='' as $$
begin
  if current_user='authenticated' and
    (new.status='adopted' or (tg_op='UPDATE' and old.status='adopted')) then
    raise exception 'Sahiplendirme ancak başvuru kabulüyle tamamlanabilir' using errcode='42501';
  end if;
  return new;
end;
$$;
create trigger listing_transition before insert or update on public.adoption_listings
  for each row execute function private.listing_transition();

grant select,insert(listing_id,motivation),update(status) on public.adoption_applications to authenticated;
create policy applications_parties on public.adoption_applications for select to authenticated
  using(applicant_id=(select auth.uid()) or exists(select 1 from public.adoption_listings l
    where l.id=listing_id and l.owner_id=(select auth.uid())));
create policy applications_create on public.adoption_applications for insert to authenticated
  with check(applicant_id=(select auth.uid()) and status='pending' and exists(
    select 1 from public.adoption_listings l where l.id=listing_id
      and l.status='open' and l.owner_id<>(select auth.uid())));
create policy applications_decision on public.adoption_applications for update to authenticated
  using(status='pending' and (applicant_id=(select auth.uid()) or exists(
    select 1 from public.adoption_listings l where l.id=listing_id and l.owner_id=(select auth.uid()))))
  with check((applicant_id=(select auth.uid()) and status='withdrawn') or
    (status in ('accepted','rejected') and exists(select 1 from public.adoption_listings l
     where l.id=listing_id and l.owner_id=(select auth.uid()))));

create function private.application_transition() returns trigger
language plpgsql security definer set search_path='' as $$
declare listing public.adoption_listings;
begin
  select * into listing from public.adoption_listings where id=new.listing_id for update;
  if tg_op='INSERT' and (listing.status is distinct from 'open' or listing.owner_id=new.applicant_id) then
    raise exception 'İlan başvuruya uygun değil' using errcode='42501';
  end if;
  if tg_op='UPDATE' and new.status='accepted' then
    if listing.owner_id is distinct from auth.uid() or listing.status<>'open' then
      raise exception 'Bu başvuru kabul edilemez' using errcode='42501';
    end if;
    update public.adoption_listings set status='adopted' where id=new.listing_id;
  end if;
  return new;
end;
$$;
create trigger application_transition before insert or update on public.adoption_applications
  for each row execute function private.application_transition();

grant delete,insert(pet_id,kind,title,description,city,latitude,longitude,observed_at,photo_path),
  update(title,description,city,latitude,longitude,observed_at,photo_path,status)
  on public.lost_found_listings to authenticated;
create policy lost_public on public.lost_found_listings for select to anon,authenticated using(status='open');
create policy lost_mine on public.lost_found_listings for all to authenticated
  using(author_id=(select auth.uid())) with check(author_id=(select auth.uid())
    and (pet_id is null or private.owns_pet(pet_id)));

grant delete,insert(title,description,city,kind,ends_at),update(title,description,city,kind,ends_at,status)
  on public.volunteer_listings to authenticated;
create policy volunteer_public on public.volunteer_listings for select to anon,authenticated
  using(status='open' and (ends_at is null or ends_at>now()));
create policy volunteer_mine on public.volunteer_listings for all to authenticated
  using(author_id=(select auth.uid())) with check(author_id=(select auth.uid()));

grant select,delete,insert(adoption_id,lost_found_id,volunteer_id) on public.favorites to authenticated;
create policy favorites_self on public.favorites for all to authenticated
  using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()) and
    (exists(select 1 from public.adoption_listings where id=adoption_id) or
     exists(select 1 from public.lost_found_listings where id=lost_found_id) or
     exists(select 1 from public.volunteer_listings where id=volunteer_id)));

-- Klinik ve veteriner kaydını yalnız yönetici eşler. Yetki ayrıca profiles.role ile doğrulanır.
grant select on public.clinics to anon, authenticated;
grant insert(name,city,address,phone,active),update(name,city,address,phone,active),delete
  on public.clinics to authenticated;
create policy clinics_public on public.clinics for select to anon,authenticated using(active);
create policy clinics_admin on public.clinics for all to authenticated
  using((select private.is_admin())) with check((select private.is_admin()));
grant select,delete,insert(profile_id,clinic_id,public_name,specialty,active),
  update(public_name,specialty,active,clinic_id) on public.veterinarians to authenticated;
create policy vets_directory on public.veterinarians for select to authenticated using(private.active_vet(profile_id));
create policy vets_admin on public.veterinarians for all to authenticated
  using((select private.is_admin())) with check((select private.is_admin()));

create function private.check_vet() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.active and not exists(select 1 from public.profiles where id=new.profile_id and role='veterinarian') then
    raise exception 'Veteriner rolü gerekli' using errcode='23514';
  end if;
  return new;
end;
$$;
create trigger check_vet before insert or update on public.veterinarians
  for each row execute function private.check_vet();

grant select,delete,insert(starts_at,ends_at) on public.availability_slots to authenticated;
create policy slots_directory on public.availability_slots for select to authenticated
  using(starts_at>now() and private.active_vet(veterinarian_id) and private.slot_free(id));
create policy slots_own on public.availability_slots for all to authenticated
  using(veterinarian_id=(select auth.uid()) and private.active_vet(veterinarian_id))
  with check(veterinarian_id=(select auth.uid()) and private.active_vet(veterinarian_id) and starts_at>now());

grant select,insert(slot_id,pet_id,reason,share_health),update(status,share_health)
  on public.appointments to authenticated;
create policy appointments_read on public.appointments for select to authenticated
  using(owner_id=(select auth.uid()) or private.assigned_vet(slot_id));
create policy appointments_create on public.appointments for insert to authenticated
  with check(owner_id=(select auth.uid()) and private.owns_pet(pet_id) and status='requested'
    and private.bookable(slot_id));
create policy appointments_edit on public.appointments for update to authenticated
  using(owner_id=(select auth.uid()) or private.assigned_vet(slot_id))
  with check(owner_id=(select auth.uid()) or private.assigned_vet(slot_id));
-- Randevu sahibi dolu saatini de okuyabilir. Randevu SELECT politikası slotları tekrar sorgulamaz.
create policy slots_booked on public.availability_slots for select to authenticated
  using(exists(select 1 from public.appointments a where a.slot_id=availability_slots.id and a.owner_id=(select auth.uid())));

create function private.appointment_transition() returns trigger
language plpgsql set search_path='' as $$
begin
  if old.owner_id=auth.uid() then
    if new.status<>old.status and not(old.status in ('requested','confirmed') and new.status='cancelled') then
      raise exception 'Randevu sahibi yalnız iptal edebilir' using errcode='42501';
    end if;
  elsif new.share_health<>old.share_health or not(
      (old.status='requested' and new.status in ('confirmed','cancelled')) or
      (old.status='confirmed' and new.status in ('completed','cancelled'))) then
    raise exception 'Randevu durumu veya paylaşım izni değiştirilemez' using errcode='42501';
  end if;
  return new;
end;
$$;
create trigger appointment_transition before update on public.appointments
  for each row execute function private.appointment_transition();

-- Bakım ve harcama kayıtları veterinerle paylaşılmaz.
grant select,delete,insert(pet_id,vaccine,administered_on,next_due_on),update(vaccine,administered_on,next_due_on)
  on public.vaccinations to authenticated;
grant select,delete,insert(pet_id,recorded_on,title,notes,document_path),update(recorded_on,title,notes,document_path)
  on public.health_records to authenticated;
grant select,delete,insert(pet_id,record_id,name,instructions,starts_on,ends_on),
  update(record_id,name,instructions,starts_on,ends_on) on public.medications to authenticated;
grant select,delete,insert(pet_id,title,due_at),update(title,due_at,completed_at) on public.care_tasks to authenticated;
grant select,delete,insert(pet_id,amount_kurus,category,spent_on,note),update(amount_kurus,category,spent_on,note)
  on public.expenses to authenticated;

do $$
declare t text;
begin
  foreach t in array array['vaccinations','health_records','medications','care_tasks','expenses'] loop
    execute format('create policy pet_owner on public.%I for all to authenticated
      using(private.owns_pet(pet_id)) with check(private.owns_pet(pet_id))',t);
    if t in ('vaccinations','health_records','medications') then
      execute format('create policy pet_vet on public.%I for select to authenticated
        using(private.health_access(pet_id))',t);
    end if;
  end loop;
end;
$$;

grant select,delete,insert(body,media_path,visibility),update(body,media_path,visibility)
  on public.posts to authenticated;
create policy posts_members on public.posts for select to authenticated using(visibility='members');
create policy posts_self on public.posts for all to authenticated
  using(author_id=(select auth.uid())) with check(author_id=(select auth.uid()));

grant select,delete,insert(post_id,body),update(body) on public.comments to authenticated;
create policy comments_read on public.comments for select to authenticated
  using(exists(select 1 from public.posts where id=post_id));
create policy comments_insert on public.comments for insert to authenticated
  with check(author_id=(select auth.uid()) and exists(select 1 from public.posts where id=post_id));
create policy comments_edit on public.comments for update to authenticated
  using(author_id=(select auth.uid()) and exists(select 1 from public.posts where id=post_id))
  with check(author_id=(select auth.uid()));
create policy comments_delete on public.comments for delete to authenticated using(author_id=(select auth.uid()));

grant select,delete,insert(post_id,comment_id) on public.likes to authenticated;
create policy likes_read on public.likes for select to authenticated
  using(exists(select 1 from public.posts where id=likes.post_id)
     or exists(select 1 from public.comments where id=likes.comment_id));
create policy likes_insert on public.likes for insert to authenticated
  with check(user_id=(select auth.uid()) and (exists(select 1 from public.posts where id=likes.post_id)
     or exists(select 1 from public.comments where id=likes.comment_id)));
create policy likes_remove on public.likes for delete to authenticated using(user_id=(select auth.uid()));

grant select,delete,insert(following_id) on public.follows to authenticated;
create policy follows_read on public.follows for select to authenticated
  using((select auth.uid()) in (follower_id,following_id));
create policy follows_create on public.follows for insert to authenticated with check(follower_id=(select auth.uid()));
create policy follows_remove on public.follows for delete to authenticated using(follower_id=(select auth.uid()));

-- İki kişilik konuşma. Çift ters sırada tekrar oluşturulamaz, üyelik istemciden eklenemez.
grant select,insert(recipient_id) on public.conversations to authenticated;
create policy conversations_read on public.conversations for select to authenticated
  using((select auth.uid()) in (creator_id,recipient_id));
create policy conversations_create on public.conversations for insert to authenticated
  with check(creator_id=(select auth.uid()));
create function private.add_members() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into public.conversation_members(conversation_id,user_id)
    values(new.id,new.creator_id),(new.id,new.recipient_id);
  return new;
end;
$$;
create trigger add_members after insert on public.conversations
  for each row execute function private.add_members();

grant select,update(last_read_at) on public.conversation_members to authenticated;
create policy members_read on public.conversation_members for select to authenticated
  using(private.member_of(conversation_id));
create policy members_mark on public.conversation_members for update to authenticated
  using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

grant select,insert(conversation_id,body) on public.messages to authenticated;
create policy messages_read on public.messages for select to authenticated
  using(private.member_of(conversation_id));
create policy messages_send on public.messages for insert to authenticated
  with check(sender_id=(select auth.uid()) and private.member_of(conversation_id));

grant select,update(read_at) on public.notifications to authenticated;
create policy notifications_read on public.notifications for select to authenticated
  using(recipient_id=(select auth.uid()));
create policy notifications_mark on public.notifications for update to authenticated
  using(recipient_id=(select auth.uid())) with check(recipient_id=(select auth.uid()));
create function private.notify_message() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into public.notifications(recipient_id,kind,body)
    select user_id,'message','Yeni bir mesajın var.'
    from public.conversation_members where conversation_id=new.conversation_id and user_id<>new.sender_id;
  return new;
end;
$$;
create trigger message_notification after insert on public.messages
  for each row execute function private.notify_message();

grant select,insert(reported_user_id,adoption_id,lost_found_id,volunteer_id,post_id,comment_id,message_id,reason),
  update(status) on public.reports to authenticated;
create policy reports_read on public.reports for select to authenticated
  using(reporter_id=(select auth.uid()) or (select private.is_admin()));
create policy reports_create on public.reports for insert to authenticated
  with check(reporter_id=(select auth.uid()) and status='open' and (
    reported_user_id is not null or
    exists(select 1 from public.adoption_listings where id=reports.adoption_id) or
    exists(select 1 from public.lost_found_listings where id=reports.lost_found_id) or
    exists(select 1 from public.volunteer_listings where id=reports.volunteer_id) or
    exists(select 1 from public.posts where id=reports.post_id) or
    exists(select 1 from public.comments where id=reports.comment_id) or
    exists(select 1 from public.messages where id=reports.message_id)
  ));
create policy reports_review on public.reports for update to authenticated
  using((select private.is_admin())) with check((select private.is_admin()));

revoke all on function private.add_members(), private.application_transition(), private.notify_message(),
 private.appointment_transition(),private.check_vet(),private.listing_transition() from public, anon, authenticated;
alter publication supabase_realtime add table public.messages, public.notifications;
