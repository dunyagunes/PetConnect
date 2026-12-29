-- Eski satırlar silinmez. Yeni herkese açık alanlara geçişte sahibin onayı gerekir.
alter table public.lost_found_listings
 add column species text check(species in ('Kedi','Köpek','Kuş','Tavşan','Kemirgen','Diğer')),
 add column district text check(length(btrim(district)) between 2 and 80),
 add column published boolean not null default false,
 add column revision integer not null default 1,
 add constraint lost_public_data check(not published or (
   species is not null and district is not null and photo_path is not null
   and ((status='open' and latitude is not null and longitude is not null)
     or (status='resolved' and latitude is null and longitude is null))
 ));
create index lost_region_idx on public.lost_found_listings (city,district,observed_at desc,id) where published;
create index lost_box_idx on public.lost_found_listings(latitude,longitude) where published and status='open';
create index lost_list_idx on public.lost_found_listings(observed_at desc,id) where published;
grant insert(species,district,published),update(species,district,published,kind) on public.lost_found_listings to authenticated;
alter policy lost_public on public.lost_found_listings using(published and status in ('open','resolved'));

create function private.lost_guard() returns trigger
language plpgsql set search_path='' as $$
declare content text;
begin
 if tg_op='UPDATE' then new.revision:=old.revision+1; end if;
 if new.status='resolved' then new.latitude:=null; new.longitude:=null; end if;
 if new.published then
   foreach content in array array[new.title,new.description,new.city,new.district] loop
     if lower(translate(content,'İI','ii')) ~ '(@|https?://|www[.]|([0-9][[:space:]().+/-]*){7}|\m(sokak|sokağı|sokagi|cadde|caddesi|mahallesi|apartmanı|apartmani|daire|telefon|whatsapp|tel|adres|bulvarı|bulvari)\M|\m(sk|sok|cad|cd|mah|apt)[.]|\mno[ :]*[0-9])' then
       raise exception 'Adresi ve iletişim bilgilerini ilandan çıkarın' using errcode='23514';
     end if;
   end loop;
 end if;
 return new;
end;
$$;
revoke all on function private.lost_guard from public,anon,authenticated;
create trigger lost_guard before insert or update on public.lost_found_listings
 for each row execute function private.lost_guard();

-- Yayımdan kaldırılan ilanların görselleri diğer kullanıcılara kapanır.
alter policy published_pet_photo on storage.objects using (
 bucket_id='pet-photos' and (
 exists(select 1 from public.adoption_listings a where a.photo_path=objects.name and a.status='open')
 or exists(select 1 from public.lost_found_listings l where l.photo_path=objects.name and l.published and l.status in ('open','resolved'))
 ));

create table public.lost_sightings (
 id uuid primary key default gen_random_uuid(),
 listing_id uuid not null references public.lost_found_listings on delete cascade,
 reporter_id uuid not null default auth.uid() references public.profiles on delete cascade,
 seen_at timestamptz not null check(isfinite(seen_at) and seen_at<=now()),
 latitude numeric(7,5) not null check(latitude between -85 and 85),
 longitude numeric(8,5) not null check(longitude between -180 and 180),
 note text not null check(length(btrim(note)) between 5 and 1200),
 created_at timestamptz not null default now(),
 unique(listing_id,reporter_id,seen_at)
);
create index sighting_reporter_idx on public.lost_sightings(reporter_id,created_at desc);
create index sighting_listing_idx on public.lost_sightings(listing_id,created_at desc,id);
alter table public.lost_sightings enable row level security;
revoke all on public.lost_sightings from public,anon,authenticated;
grant select,insert(listing_id,seen_at,latitude,longitude,note) on public.lost_sightings to authenticated;
create policy sighting_parties on public.lost_sightings for select to authenticated using (
 reporter_id=(select auth.uid()) or exists(select 1 from public.lost_found_listings l
 where l.id=listing_id and l.author_id=(select auth.uid())));
create policy sighting_report on public.lost_sightings for insert to authenticated with check (
 reporter_id=(select auth.uid()) and exists(select 1 from public.lost_found_listings l
 where l.id=listing_id and l.status='open' and l.published and l.author_id<>(select auth.uid()) and seen_at>=l.observed_at));

alter table public.notifications drop constraint notifications_kind_check,
 add constraint notifications_kind_check check(kind in ('message','application','appointment','care','system','sighting')),
 add column lost_listing_id uuid references public.lost_found_listings on delete cascade;
create index notifications_lost_idx on public.notifications(lost_listing_id) where lost_listing_id is not null;
create function private.notice_sighting() returns trigger
language plpgsql security definer set search_path='' as $$
declare l public.lost_found_listings;
begin
 select * into l from public.lost_found_listings where id=new.listing_id for share;
 if not found or not l.published or l.status<>'open' or l.author_id=new.reporter_id or new.seen_at<l.observed_at then
  raise exception 'Gözlem bildirimi yapılamaz' using errcode='42501';
 end if;
 insert into public.notifications(recipient_id,kind,body,lost_listing_id)
 values(l.author_id,'sighting',l.title||' ilanına yeni bir görgü bildirimi geldi.',l.id);
 return new;
end;
$$;
revoke all on function private.notice_sighting from public,anon,authenticated;
create trigger notice_sighting after insert on public.lost_sightings for each row execute function private.notice_sighting();

-- Konuşma tarafını ilan veya sahibi olunan ilana gönderilmiş bildirim belirler.
create function public.lost_message(p_listing uuid,p_body text,p_report uuid default null)
returns uuid language plpgsql security invoker set search_path='' as $$
declare l public.lost_found_listings; target uuid; room uuid;
begin
 select * into l from public.lost_found_listings where id=p_listing and published and status='open';
 if p_report is null then target:=l.author_id;
 elsif l.author_id=auth.uid() then
  select reporter_id into target from public.lost_sightings where id=p_report and listing_id=l.id;
 end if;
 if target is null or target=auth.uid() or length(btrim(p_body)) not between 1 and 4000 then
  raise exception 'Geçersiz alıcı' using errcode='42501';
 end if;
 insert into public.conversations(recipient_id) values(target) on conflict do nothing;
 select id into room from public.conversations where (creator_id=auth.uid() and recipient_id=target) or (creator_id=target and recipient_id=auth.uid());
 insert into public.messages(conversation_id,body) values(room,'['||l.title||']'||chr(10)||btrim(p_body));
 return room;
end;
$$;
revoke all on function public.lost_message from public,anon;
grant execute on function public.lost_message to authenticated;

-- Liste ve harita aynı aramayı kullanır. Alan sırası güney, batı, kuzey, doğu.
create function public.find_lost(q text default '', province text default '', area text default '', animal text default '',
 state text default '', bounds float8[] default null)
returns table(id uuid,title text,description text,kind text,status text,photo_path text,city text,district text,
 species text,latitude numeric,longitude numeric,observed_at timestamptz)
language sql stable security invoker set search_path='' as $$
 select l.id,l.title,l.description,l.kind,l.status,l.photo_path,l.city,l.district,l.species,l.latitude,l.longitude,l.observed_at
 from public.lost_found_listings l
 where l.published and l.status in ('open','resolved')
 and (state='' or (state='resolved' and l.status='resolved') or (l.status='open' and l.kind=state))
 and (animal='' or animal=l.species)
 and strpos(lower(translate(l.city,'İIÇĞÖŞÜçğıöşü','iicgosucgiosu')),lower(translate(province,'İIÇĞÖŞÜçğıöşü','iicgosucgiosu')))>0
 and strpos(lower(translate(l.district,'İIÇĞÖŞÜçğıöşü','iicgosucgiosu')),lower(translate(area,'İIÇĞÖŞÜçğıöşü','iicgosucgiosu')))>0
 and strpos(lower(translate(l.title||' '||l.description||' '||l.city||' '||l.district||' '||l.species,'İIÇĞÖŞÜçğıöşü','iicgosucgiosu')),
            lower(translate(q,'İIÇĞÖŞÜçğıöşü','iicgosucgiosu')))>0
 and (bounds is null or (l.latitude between bounds[1] and bounds[3] and l.longitude between bounds[2] and bounds[4]))
 order by l.observed_at desc,l.id;
$$;
revoke all on function public.find_lost from public;
grant execute on function public.find_lost to anon,authenticated;
notify pgrst,'reload schema';
