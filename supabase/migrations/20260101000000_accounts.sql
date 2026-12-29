create type public.app_role as enum ('owner', 'veterinarian', 'shelter', 'admin');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (length(trim(display_name)) between 2 and 60),
  role public.app_role not null default 'owner',
  avatar_path text check (avatar_path ~ ('^' || id::text || '/[0-9a-f-]{36}$')),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select, update (display_name, avatar_path) on public.profiles to authenticated;
create policy own_profile_read on public.profiles for select to authenticated
  using ((select auth.uid()) = id);
create policy own_profile_edit on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create schema if not exists private;
create function private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  chosen_name text := left(trim(new.raw_user_meta_data ->> 'display_name'), 60);
begin
  insert into public.profiles (id, display_name)
  values (new.id, case when length(chosen_name) >= 2 then chosen_name else 'Pati Dostu' end);
  return new;
end;
$$;
revoke all on function private.create_profile() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.create_profile();

insert into public.profiles (id, display_name)
select id, 'Pati Dostu' from auth.users on conflict do nothing;

create function private.touch_profile() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger touch_profile before update on public.profiles
  for each row execute function private.touch_profile();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars','avatars',false,819200,array['image/jpeg','image/webp','image/png']);

create policy avatar_read on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid()::text));
create policy avatar_create on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and name ~ ('^' || (select auth.uid()::text) || '/[0-9a-f-]{36}$'));
create policy avatar_remove on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid()::text));

alter publication supabase_realtime add table public.profiles;
