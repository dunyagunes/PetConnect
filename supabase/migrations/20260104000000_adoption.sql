-- İlan sahibinin açıkça yayımladığı alanlar. Özel pets tablosunu ziyaretçilere açma.
alter table public.adoption_listings
 add column species text check (length(btrim(species)) between 2 and 50),
 add column breed text check (length(btrim(breed)) between 2 and 100),
 add column birth_month date check (birth_month between '1800-01-01' and current_date and extract(day from birth_month)=1),
 add column sex text not null default 'unknown' check (sex in ('male','female','unknown')),
 add column vaccination text not null default 'unknown' check(vaccination in ('full','partial','none','unknown')),
 add column neutered text not null default 'unknown' check(neutered in ('yes','no','unknown')),
 add column energy text not null default 'unknown' check(energy in ('low','medium','high','unknown')),
 add column home_need text not null default 'unknown' check(home_need in ('any','garden','unknown')),
 add column with_kids text not null default 'unknown' check(with_kids in ('yes','no','unknown')),
 add column with_pets text not null default 'unknown' check(with_pets in ('yes','no','unknown')),
 add column gallery text[] not null default '{}',
 add column revision integer not null default 1;

create function private.valid_gallery(owner uuid, cover text, extra text[]) returns boolean
language sql immutable set search_path='' as $$
 select cardinality(extra)<=3 and (cardinality(extra)=0 or
   (cover is not null and array_ndims(extra)=1 and (select count(distinct path) from unnest(extra) path
    where path<>cover and path ~ ('^'||owner||'/[a-f0-9-]{36}\.(jpg|png|webp)$'))=cardinality(extra)));
$$;
revoke all on function private.valid_gallery from public,anon;
grant execute on function private.valid_gallery to authenticated;
alter table public.adoption_listings add constraint adoption_gallery_valid check(private.valid_gallery(owner_id,photo_path,gallery));
create index adoption_open_date on public.adoption_listings(created_at desc,id) where status='open';
create index adoption_open_filter on public.adoption_listings(species,birth_month,sex) where status='open';
create index adoption_gallery_idx on public.adoption_listings using gin (gallery) where status='open';
create index adoption_incoming_idx on public.adoption_applications(listing_id,status,created_at desc);
grant insert(species,breed,birth_month,sex,vaccination,neutered,energy,home_need,with_kids,with_pets,gallery),
 update(species,breed,birth_month,sex,vaccination,neutered,energy,home_need,with_kids,with_pets,gallery)
 on public.adoption_listings to authenticated;

create policy published_gallery on storage.objects for select to anon,authenticated
 using(bucket_id='pet-photos' and exists(select 1 from public.adoption_listings l
    where l.status='open' and l.gallery @> array[objects.name]));

create function private.adoption_revision() returns trigger language plpgsql set search_path='' as $$
begin
 new.revision:=old.revision+1;
 return new;
end;
$$;
revoke all on function private.adoption_revision from public,anon,authenticated;
create trigger adoption_revision before update on public.adoption_listings
 for each row execute function private.adoption_revision();

-- Yeni özel hayvan kartı ile ilan aynı işlemde oluşur. Eski karta ait veriler değiştirilmez.
create function public.publish_adoption(p_data jsonb,p_photos text[]) returns uuid
language plpgsql security invoker set search_path='' as $$
declare
 pet uuid:=nullif(p_data->>'pet_id','')::uuid;
 result uuid;
begin
 if auth.uid() is null or p_photos[1] is null or nullif(btrim(p_data->>'name'),'') is null then
   raise exception 'Eksik ilan' using errcode='22023';
 end if;
 if pet is null then
   insert into public.pets(name,species,breed,sex)
   values(p_data->>'name',p_data->>'species',p_data->>'breed',p_data->>'sex') returning id into pet;
 end if;
 insert into public.adoption_listings(pet_id,title,description,city,photo_path,gallery,status,species,breed,birth_month,sex,
   vaccination,neutered,energy,home_need,with_kids,with_pets)
 values(pet,p_data->>'title',p_data->>'description',p_data->>'city',p_photos[1],p_photos[2:4],'open',
   p_data->>'species',p_data->>'breed',(p_data->>'birth_month')::date,p_data->>'sex',p_data->>'vaccination',
   p_data->>'neutered',p_data->>'energy',p_data->>'home_need',p_data->>'with_kids',p_data->>'with_pets')
 returning id into result;
 return result;
end;
$$;
revoke all on function public.publish_adoption from public,anon;
grant execute on function public.publish_adoption to authenticated;

-- İlan kapandıktan sonra da başvuran kendi başvurusunun başlığını görür.
alter table public.adoption_applications add column listing_title text, add column applicant_name text;
update public.adoption_applications a set listing_title=l.title
 from public.adoption_listings l where a.listing_id=l.id;
create function private.adoption_snapshot() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 select title into new.listing_title from public.adoption_listings where id=new.listing_id;
 select display_name into new.applicant_name from public.profiles where id=new.applicant_id;
 return new;
end;
$$;
create trigger adoption_snapshot before insert on public.adoption_applications
 for each row execute function private.adoption_snapshot();

create function private.adoption_result() returns trigger
language plpgsql security definer set search_path='' as $$
declare l public.adoption_listings;
begin
 select * into l from public.adoption_listings where id=new.listing_id;
 if tg_op='INSERT' then
  insert into public.notifications(recipient_id,kind,body)
    values(l.owner_id,'application',l.title||' ilanına yeni bir başvuru geldi.');
 elsif new.status in ('accepted','rejected') and old.status='pending' then
  insert into public.notifications(recipient_id,kind,body)
    values(new.applicant_id,'application',l.title||case new.status when 'accepted'
      then ' için başvurun kabul edildi.' else ' için başvurun olumsuz sonuçlandı.' end);
  if new.status='accepted' then
   update public.adoption_applications set status='rejected'
    where listing_id=new.listing_id and id<>new.id and status='pending';
  end if;
 end if;
 return new;
end;
$$;
create trigger adoption_result after insert or update of status on public.adoption_applications
 for each row execute function private.adoption_result();
revoke all on function private.adoption_result(),private.adoption_snapshot() from public,anon,authenticated;

-- Önce ilanı kilitle, iki sekmenin aynı anda verdiği kararlardan yalnızca ilkini uygula.
create function public.decide_adoption(p_listing uuid,p_application uuid,p_decision text) returns boolean
language plpgsql security invoker set search_path='' as $$
begin
 perform 1 from public.adoption_listings where id=p_listing and owner_id=auth.uid() and status='open' for update;
 if not found or p_decision not in ('accepted','rejected') then return false; end if;
 update public.adoption_applications set status=p_decision
 where id=p_application and listing_id=p_listing and status='pending';
 return found;
end;
$$;
revoke all on function public.decide_adoption from public,anon;
grant execute on function public.decide_adoption to authenticated;

-- Alıcı formdan alınmaz. Aynı iki kullanıcı arasındaki görüşme her iki yönde de tektir.
create function public.adoption_message(p_listing uuid,p_body text,p_application uuid default null)
returns uuid language plpgsql security invoker set search_path='' as $$
declare
 l public.adoption_listings;
 target uuid;
 room uuid;
begin
 select * into l from public.adoption_listings where id=p_listing;
 if p_application is null and l.status='open' then
   target:=l.owner_id;
 elsif l.owner_id=auth.uid() then
   select applicant_id into target from public.adoption_applications
    where id=p_application and listing_id=l.id and status in ('pending','accepted');
 end if;
 if target is null or target=auth.uid() or length(btrim(p_body)) not between 1 and 4000 then
  raise exception 'Geçersiz mesaj' using errcode='42501';
 end if;
 insert into public.conversations(recipient_id) values(target) on conflict do nothing;
 select id into room from public.conversations
 where (creator_id=auth.uid() and recipient_id=target) or (creator_id=target and recipient_id=auth.uid());
 insert into public.messages(conversation_id,body) values(room,'['||l.title||']'||chr(10)||btrim(p_body));
 return room;
end;
$$;
revoke all on function public.adoption_message from public,anon;
grant execute on function public.adoption_message to authenticated;

-- Filtreleme, açıklanabilir uyum sıralaması ve ardından PostgREST Range ile sayfalama.
create function public.find_adoptions(f jsonb default '{}'::jsonb)
returns table (id uuid,title text,description text,city text,photo_path text,species text,breed text,
 sex text,months int,score int,reasons text[])
language sql stable security invoker set search_path='' as $$
 with options as (
  select coalesce(f->>'match','')='1' as smart,
   coalesce(f->>'kids','')='1' as kids, coalesce(f->>'pets','')='1' as pets,
   nullif(f->>'prefer','') as preferred, f->>'home' as home, f->>'pace' as pace
 ), candidates as (
  select l.*,o.*, (12*(extract(year from current_date)-extract(year from l.birth_month))+
   extract(month from current_date)-extract(month from l.birth_month))::int as age_months
  from public.adoption_listings l cross join options o
  where l.status='open'
   and (nullif(f->>'species','') is null or l.species=f->>'species')
   and (nullif(f->>'sex','') is null or l.sex=f->>'sex')
   and (nullif(f->>'vaccination','') is null or l.vaccination=f->>'vaccination')
   and (nullif(f->>'neutered','') is null or l.neutered=f->>'neutered')
   and strpos(lower(translate(l.city,'İI','ii')),lower(translate(coalesce(f->>'sehir',''),'İI','ii')))>0
   and strpos(lower(translate(coalesce(l.breed,''),'İI','ii')),lower(translate(coalesce(f->>'breed',''),'İI','ii')))>0
   and strpos(lower(translate(l.title||' '||coalesce(l.species,'')||' '||coalesce(l.breed,'')||' '||l.description,'İI','ii')),
               lower(translate(coalesce(f->>'ara',''),'İI','ii')))>0
   and (not o.smart or (not(o.kids and l.with_kids='no') and not(o.pets and l.with_pets='no')
     and not(o.home='flat' and l.home_need='garden')))
 ), rules as (
  select c.*,
   case when energy=pace then 35 when (pace='medium' and energy in ('low','high')) or
     (energy='medium' and pace in ('low','high')) then 18 else 0 end as activity,
   home_need='any' or (home_need='garden' and home='garden') as space_ok
  from candidates c where case f->>'age'
   when 'baby' then age_months<12 when 'young' then age_months between 12 and 35
   when 'adult' then age_months between 36 and 83 when 'senior' then age_months>=84 else true end
 )
 select r.id,r.title,r.description,r.city,r.photo_path,r.species,r.breed,r.sex,r.age_months,
  case when smart then round(100.0*(activity+case when space_ok then 25 else 0 end
   +case when preferred=r.species then 20 else 0 end
   +case when kids and with_kids='yes' then 10 else 0 end
   +case when pets and with_pets='yes' then 10 else 0 end)
   /(60+case when preferred is not null then 20 else 0 end
       +case when kids then 10 else 0 end+case when pets then 10 else 0 end))::int end,
  case when smart then array_remove(array[
   case when activity=35 then 'Enerjisi yaşam tempona uygun' when activity=18 then 'Enerjisi yaşam tempona yakın'
      when energy='unknown' then 'Enerji düzeyi bilinmiyor' else 'Yaşam temponuz farklı' end,
   case when space_ok then 'Ev koşulların uygun' else 'Ev ihtiyacı bilinmiyor' end,
   case when preferred=r.species then 'Tercih ettiğin tür' when preferred is not null then 'Tür tercihin farklı' end,
   case when kids then case when with_kids='yes' then 'Çocuklarla uyumlu' else 'Çocuklarla uyumu bilinmiyor' end end,
   case when pets then case when with_pets='yes' then 'Diğer hayvanlarla uyumlu' else 'Diğer hayvanlarla uyumu bilinmiyor' end end
  ],null) end
 from rules r order by 10 desc nulls last,r.created_at desc,r.id;
$$;
revoke all on function public.find_adoptions from public;
grant execute on function public.find_adoptions to anon,authenticated;
notify pgrst,'reload schema';
