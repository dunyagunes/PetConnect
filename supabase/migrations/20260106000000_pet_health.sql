-- Kimlik adresi hayvan kimliğinden bağımsızdır. Eski hayvanlar özel kalır.
alter table public.pets
 add column qr_code uuid unique,
 add column portrait text check(length(portrait)<=140000 and portrait ~ '^[A-Za-z0-9+/]+=*$'),
 add column revision integer not null default 1;
grant insert(qr_code,portrait), update(qr_code,portrait) on public.pets to authenticated;
create function private.pet_revision() returns trigger language plpgsql set search_path='' as $$
begin
 new.revision:=old.revision+1;
 if new.photo_path is distinct from old.photo_path and new.portrait is not distinct from old.portrait then
  new.portrait:=null;
 end if;
 return new;
end;
$$;
revoke all on function private.pet_revision from public,anon,authenticated;
create trigger pet_revision before update on public.pets for each row execute function private.pet_revision();

-- Yalnız izinli alanlar. Storage yolu, sahip, çip, doğum günü ve sağlık bilgisi yok.
create function public.pet_identity(code uuid) returns table(name text,species text,breed text,sex text,portrait text)
language sql stable security definer set search_path='' as $$
 select p.name,p.species,p.breed,p.sex,p.portrait from public.pets p where p.qr_code=code;
$$;
revoke all on function public.pet_identity from public;
grant execute on function public.pet_identity to anon,authenticated;

create table public.pet_weights (
 id uuid primary key default gen_random_uuid(),
 pet_id uuid not null references public.pets on delete cascade,
 measured_on date not null check(isfinite(measured_on) and measured_on<=(now() at time zone 'Europe/Istanbul')::date),
 kg numeric(9,3) not null check(kg>0 and kg<=100000),
 unique(pet_id,measured_on)
);
create table public.pet_memories (
 id uuid primary key default gen_random_uuid(),
 pet_id uuid not null,
 owner_id uuid not null default auth.uid(),
 foreign key(pet_id,owner_id) references public.pets(id,owner_id) on delete cascade,
 photo_path text not null unique check(photo_path ~ ('^'||owner_id||'/album/'||pet_id||'/[a-f0-9-]{36}\.webp$')),
 caption text not null check(length(btrim(caption)) between 1 and 500),
 taken_on date not null check(isfinite(taken_on) and taken_on<=(now() at time zone 'Europe/Istanbul')::date)
);
create index memory_pet_idx on public.pet_memories(pet_id,taken_on desc);
create index memory_owner_idx on public.pet_memories(owner_id);
create policy album_upload on storage.objects for insert to authenticated with check(
 bucket_id='pet-photos' and exists(select 1 from public.pets p where p.owner_id=auth.uid()
 and objects.name ~ ('^'||p.owner_id||'/album/'||p.id||'/[a-f0-9-]{36}\.webp$')));
create table public.pet_health_grants(
 id uuid primary key default gen_random_uuid(),
 pet_id uuid not null references public.pets on delete cascade,
 vet_id uuid not null references public.veterinarians(profile_id) on delete cascade,
 expires_at timestamptz not null check(isfinite(expires_at) and expires_at>now() and expires_at<=now()+interval '90 days'),
 unique(pet_id,vet_id)
);
create index grant_vet_idx on public.pet_health_grants(vet_id,expires_at);
alter table public.pet_health_grants enable row level security;
alter table public.pet_weights enable row level security;
alter table public.pet_memories enable row level security;
revoke all on public.pet_weights,public.pet_memories,public.pet_health_grants from public,anon,authenticated;
grant select,delete,insert(pet_id,measured_on,kg),update(measured_on,kg) on public.pet_weights to authenticated;
grant select,delete,insert(pet_id,photo_path,caption,taken_on),update(caption,taken_on) on public.pet_memories to authenticated;
grant select,delete,insert(pet_id,vet_id,expires_at) on public.pet_health_grants to authenticated;
create policy weight_owner on public.pet_weights for all to authenticated
 using(private.owns_pet(pet_id)) with check(private.owns_pet(pet_id));
create policy memory_owner on public.pet_memories for all to authenticated
 using(owner_id=auth.uid()) with check(owner_id=auth.uid() and private.owns_pet(pet_id));
create policy grant_owner on public.pet_health_grants for all to authenticated
 using(private.owns_pet(pet_id)) with check(private.owns_pet(pet_id) and vet_id<>auth.uid() and private.active_vet(vet_id));

-- Randevu onayı tek başına paylaşım sayılmaz. Her istekte rol ve süre yeniden denetlenir.
create or replace function private.health_access(pet uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select private.active_vet(auth.uid()) and (
 exists(select 1 from public.pet_health_grants g where g.pet_id=pet and g.vet_id=auth.uid() and g.expires_at>now())
 or exists(select 1 from public.appointments a join public.availability_slots s on s.id=a.slot_id
 where a.pet_id=pet and s.veterinarian_id=auth.uid() and a.share_health and a.status='confirmed'
 and now()>=s.starts_at-interval '24 hours' and now()<s.ends_at));
$$;
create policy weight_vet on public.pet_weights for select to authenticated using(private.health_access(pet_id));
alter table public.vaccinations add column entered_by uuid default auth.uid() references public.profiles on delete set null;
create index vaccination_source on public.vaccinations(entered_by);
create policy vaccine_vet_insert on public.vaccinations for insert to authenticated
 with check(private.health_access(pet_id) and entered_by=auth.uid());
alter table public.health_records add column clinic text check(length(btrim(clinic)) between 2 and 140);
grant insert(clinic),update(clinic) on public.health_records to authenticated;

create function public.shared_pets(target uuid default null)
returns table(id uuid,name text,species text,breed text,sex text,birth_date date)
language sql stable security definer set search_path='' as $$
 select p.id,p.name,p.species,p.breed,p.sex,p.birth_date from public.pets p
 where (target is null or p.id=target) and p.owner_id<>auth.uid() and private.health_access(p.id)
 order by p.name,p.id;
$$;
revoke all on function public.shared_pets from public,anon;
grant execute on function public.shared_pets to authenticated;

-- İlk tartım ve profil tek işlemde yazılır.
create function public.create_pet(fields jsonb) returns uuid
language plpgsql security invoker set search_path='' as $$
declare pet uuid;
begin
 insert into public.pets(name,species,breed,sex,birth_date,microchip,photo_path,portrait,qr_code)
 values(fields->>'name',fields->>'species',fields->>'breed',fields->>'sex',(fields->>'birth_date')::date,
 fields->>'microchip',fields->>'photo_path',fields->>'portrait',case when (fields->>'share')::boolean then gen_random_uuid() end)
 returning id into pet;
 if fields->>'kg' is not null then
 insert into public.pet_weights(pet_id,measured_on,kg) values(pet,(now() at time zone 'Europe/Istanbul')::date,(fields->>'kg')::numeric);
 end if;
 return pet;
end;
$$;
revoke all on function public.create_pet from public,anon;
grant execute on function public.create_pet to authenticated;
notify pgrst,'reload schema';
