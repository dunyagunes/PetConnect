-- Önce yapı ve varsayılan erişim engeli. İstemcilere izinler sonraki migration'da açılır.
create extension if not exists btree_gist with schema extensions;
set local search_path = public, extensions, pg_catalog;

alter table public.profiles add column created_at timestamptz;
update public.profiles p set created_at = coalesce(u.created_at, p.updated_at)
from auth.users u where u.id=p.id;
alter table public.profiles alter column created_at set default now(),
  alter column created_at set not null;

create table public.pets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 80),
  species text not null check (length(btrim(species)) between 1 and 50),
  breed text check (length(btrim(breed)) between 1 and 100),
  sex text not null default 'unknown' check (sex in ('female','male','unknown')),
  birth_date date check (birth_date between date '1800-01-01' and current_date),
  microchip text unique check (microchip ~ '^[0-9]{15}$'),
  photo_path text check (photo_path ~ ('^'||owner_id||'/[a-f0-9-]{36}\.(jpg|png|webp)$')),
  created_at timestamptz not null default now(),
  unique(id,owner_id)
);
create index pets_owner_idx on public.pets(owner_id,created_at desc);

-- Herkese açık alanlar, mikroçip ve sağlık verisi içeren özel hayvan kartından ayrıdır.
create table public.adoption_listings (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null,
  owner_id uuid not null default auth.uid(),
  foreign key(pet_id,owner_id) references public.pets(id,owner_id) on delete cascade,
  title text not null check(length(btrim(title)) between 3 and 140),
  description text not null check(length(btrim(description)) between 5 and 5000),
  city text not null check(length(btrim(city)) between 2 and 80),
  photo_path text check (photo_path ~ ('^'||owner_id||'/[a-f0-9-]{36}\.(jpg|png|webp)$')),
  status text not null default 'draft' check(status in ('draft','open','closed','adopted')),
  created_at timestamptz not null default now()
);
create unique index one_open_adoption on public.adoption_listings(pet_id) where status='open';
create index adoption_pet_idx on public.adoption_listings(pet_id,owner_id);
create index adoption_owner_idx on public.adoption_listings(owner_id);
create index adoption_feed_idx on public.adoption_listings(status,city,created_at desc,id);

create table public.adoption_applications (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.adoption_listings on delete cascade,
  applicant_id uuid not null default auth.uid() references public.profiles on delete cascade,
  motivation text not null check(length(btrim(motivation)) between 5 and 3000),
  status text not null default 'pending' check(status in ('pending','withdrawn','accepted','rejected')),
  created_at timestamptz not null default now(),
  unique(listing_id,applicant_id)
);
create unique index one_accepted_application on public.adoption_applications(listing_id) where status='accepted';
create index applications_user_idx on public.adoption_applications(applicant_id,created_at desc);

create table public.lost_found_listings (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles on delete cascade,
  pet_id uuid,
  foreign key(pet_id,author_id) references public.pets(id,owner_id) on delete cascade,
  kind text not null check(kind in ('lost','found')),
  title text not null check(length(btrim(title)) between 3 and 140),
  description text not null check(length(btrim(description)) between 5 and 5000),
  city text not null check(length(btrim(city)) between 2 and 80),
  -- Kamusal haritada yaklaşık konum için iki ondalık hane.
  latitude numeric(4,2) check(latitude between -90 and 90),
  longitude numeric(5,2) check(longitude between -180 and 180),
  check ((latitude is null) = (longitude is null)),
  observed_at timestamptz not null check (isfinite(observed_at) and observed_at <= now()),
  photo_path text check (photo_path ~ ('^'||author_id||'/[a-f0-9-]{36}\.(jpg|png|webp)$')),
  status text not null default 'open' check(status in ('open','resolved','closed')),
  created_at timestamptz not null default now()
);
create index lost_author_idx on public.lost_found_listings(author_id);
create index lost_pet_idx on public.lost_found_listings(pet_id,author_id);
create index lost_feed_idx on public.lost_found_listings(status,kind,city,observed_at desc);

create table public.volunteer_listings (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles on delete cascade,
  title text not null check(length(btrim(title)) between 3 and 140),
  description text not null check(length(btrim(description)) between 5 and 5000),
  city text not null check(length(btrim(city)) between 2 and 80),
  kind text not null check(kind in ('volunteer','supplies','transport','foster')),
  status text not null default 'open' check(status in ('open','closed')),
  created_at timestamptz not null default now(),
  ends_at timestamptz check (isfinite(ends_at) and ends_at>created_at)
);
create index volunteer_author_idx on public.volunteer_listings(author_id);
create index volunteer_feed_idx on public.volunteer_listings(status,city,created_at desc);

create table public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  adoption_id uuid references public.adoption_listings on delete cascade,
  lost_found_id uuid references public.lost_found_listings on delete cascade,
  volunteer_id uuid references public.volunteer_listings on delete cascade,
  check (num_nonnulls(adoption_id,lost_found_id,volunteer_id)=1),
  created_at timestamptz not null default now(),
  unique(adoption_id,user_id), unique(lost_found_id,user_id), unique(volunteer_id,user_id)
);
create index favorites_user_idx on public.favorites(user_id,created_at desc);

create table public.clinics (
  id uuid primary key default gen_random_uuid(),
  name text not null check(length(btrim(name)) between 2 and 140),
  city text not null check(length(btrim(city)) between 2 and 80),
  address text not null check(length(btrim(address)) between 5 and 500),
  phone text check(phone ~ '^\+[1-9][0-9]{7,14}$'),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique(city,name,address)
);

create table public.veterinarians (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  clinic_id uuid not null references public.clinics on delete restrict,
  public_name text not null check(length(btrim(public_name)) between 2 and 100),
  specialty text check(length(btrim(specialty)) between 2 and 140),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index veterinarians_clinic_idx on public.veterinarians(clinic_id);

create table public.availability_slots (
  id uuid primary key default gen_random_uuid(),
  veterinarian_id uuid not null default auth.uid() references public.veterinarians on delete cascade,
  starts_at timestamptz not null check(isfinite(starts_at)),
  ends_at timestamptz not null check(isfinite(ends_at)),
  check (ends_at>starts_at and ends_at<=starts_at+interval '8 hours'),
  exclude using gist(veterinarian_id with =,tstzrange(starts_at,ends_at,'[)') with &&),
  created_at timestamptz not null default now()
);
create index slots_vet_time_idx on public.availability_slots(veterinarian_id,starts_at);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  slot_id uuid not null references public.availability_slots on delete restrict,
  pet_id uuid not null,
  owner_id uuid not null default auth.uid(),
  foreign key(pet_id,owner_id) references public.pets(id,owner_id) on delete cascade,
  reason text not null check(length(btrim(reason)) between 2 and 1000),
  status text not null default 'requested' check(status in ('requested','confirmed','cancelled','completed')),
  share_health boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index one_booking_per_slot on public.appointments(slot_id) where status <> 'cancelled';
create index appointment_slot_idx on public.appointments(slot_id);
create index appointment_pet_idx on public.appointments(pet_id,owner_id);
create index appointment_owner_idx on public.appointments(owner_id,created_at desc);

create table public.vaccinations (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references public.pets on delete cascade,
  vaccine text not null check(length(btrim(vaccine)) between 2 and 140),
  administered_on date check(isfinite(administered_on) and administered_on<=current_date),
  next_due_on date check(isfinite(next_due_on) and next_due_on>administered_on),
  check(num_nonnulls(administered_on,next_due_on)>0),
  created_at timestamptz not null default now()
);
create index vaccine_due_idx on public.vaccinations(pet_id,next_due_on);

create table public.health_records (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null,
  owner_id uuid not null default auth.uid(),
  foreign key(pet_id,owner_id) references public.pets(id,owner_id) on delete cascade,
  recorded_on date not null default current_date check(isfinite(recorded_on) and recorded_on<=current_date),
  title text not null check(length(btrim(title)) between 2 and 140),
  notes text not null check(length(btrim(notes)) between 1 and 10000),
  document_path text unique check(document_path ~
    ('^'||owner_id||'/'||pet_id||'/[a-f0-9-]{36}\.(pdf|png|jpg)$')),
  created_at timestamptz not null default now(),
  unique(id,pet_id)
);
create index health_pet_idx on public.health_records(pet_id,owner_id,recorded_on desc);
create index health_owner_idx on public.health_records(owner_id);

create table public.medications (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references public.pets on delete cascade,
  record_id uuid,
  foreign key(record_id,pet_id) references public.health_records(id,pet_id) on delete set null(record_id),
  name text not null check(length(btrim(name)) between 1 and 140),
  instructions text not null check(length(btrim(instructions)) between 1 and 2000),
  starts_on date not null check(isfinite(starts_on)),
  ends_on date check(isfinite(ends_on) and ends_on>=starts_on),
  created_at timestamptz not null default now()
);
create index medication_pet_idx on public.medications(pet_id,starts_on);
create index medication_record_idx on public.medications(record_id,pet_id);

create table public.care_tasks (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references public.pets on delete cascade,
  title text not null check(length(btrim(title)) between 1 and 160),
  due_at timestamptz not null check(isfinite(due_at)),
  completed_at timestamptz check(isfinite(completed_at) and completed_at<=now()),
  created_at timestamptz not null default now()
);
create index care_pet_idx on public.care_tasks(pet_id,due_at);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references public.pets on delete cascade,
  amount_kurus bigint not null check(amount_kurus between 1 and 999999999999),
  category text not null check(category in ('food','health','care','equipment','other')),
  spent_on date not null default current_date check(isfinite(spent_on) and spent_on<=current_date),
  note text check(length(note)<=500),
  created_at timestamptz not null default now()
);
create index expenses_pet_idx on public.expenses(pet_id,spent_on desc);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles on delete cascade,
  body text not null check(length(btrim(body)) between 1 and 5000),
  media_path text check(media_path ~ ('^'||author_id||'/[a-f0-9-]{36}\.(jpg|png|webp)$')),
  visibility text not null default 'members' check(visibility in ('members','private')),
  created_at timestamptz not null default now()
);
create index posts_author_idx on public.posts(author_id,created_at desc);
create index posts_feed_idx on public.posts(visibility,created_at desc,id);
create index posts_media_idx on public.posts(media_path) where media_path is not null;

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles on delete cascade,
  body text not null check(length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index comments_post_idx on public.comments(post_id,created_at);
create index comments_author_idx on public.comments(author_id);

create table public.likes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  post_id uuid references public.posts on delete cascade,
  comment_id uuid references public.comments on delete cascade,
  check(num_nonnulls(post_id,comment_id)=1),
  created_at timestamptz not null default now(),
  unique(post_id,user_id), unique(comment_id,user_id)
);
create index likes_user_idx on public.likes(user_id);

create table public.follows (
  follower_id uuid not null default auth.uid() references public.profiles on delete cascade,
  following_id uuid not null references public.profiles on delete cascade,
  primary key(follower_id,following_id),
  check(follower_id<>following_id),
  created_at timestamptz not null default now()
);
create index follows_target_idx on public.follows(following_id);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null default auth.uid() references public.profiles on delete cascade,
  recipient_id uuid not null references public.profiles on delete cascade,
  check(creator_id<>recipient_id),
  created_at timestamptz not null default now()
);
create unique index conversation_pair on public.conversations
 (least(creator_id,recipient_id),greatest(creator_id,recipient_id));
create index conversations_creator_idx on public.conversations(creator_id);
create index conversations_recipient_idx on public.conversations(recipient_id);

create table public.conversation_members (
  conversation_id uuid not null references public.conversations on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  primary key(conversation_id,user_id),
  joined_at timestamptz not null default now(),
  last_read_at timestamptz check(last_read_at>=joined_at and last_read_at<=now())
);
create index members_user_idx on public.conversation_members(user_id,conversation_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  sender_id uuid not null default auth.uid(),
  foreign key(conversation_id,sender_id)
    references public.conversation_members(conversation_id,user_id) on delete cascade,
  body text not null check(length(btrim(body)) between 1 and 5000),
  created_at timestamptz not null default now()
);
create index messages_feed_idx on public.messages(conversation_id,created_at desc,id);
create index messages_sender_idx on public.messages(sender_id,conversation_id);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles on delete cascade,
  kind text not null check(kind in ('message','application','appointment','care','system')),
  body text not null check(length(btrim(body)) between 1 and 500),
  read_at timestamptz check(read_at>=created_at and read_at<=now()),
  created_at timestamptz not null default now()
);
create index notifications_feed_idx on public.notifications(recipient_id,created_at desc,id);
create index notifications_unread_idx on public.notifications(recipient_id) where read_at is null;

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles on delete cascade,
  reported_user_id uuid references public.profiles on delete cascade,
  adoption_id uuid references public.adoption_listings on delete cascade,
  lost_found_id uuid references public.lost_found_listings on delete cascade,
  volunteer_id uuid references public.volunteer_listings on delete cascade,
  post_id uuid references public.posts on delete cascade,
  comment_id uuid references public.comments on delete cascade,
  message_id uuid references public.messages on delete cascade,
  check(num_nonnulls(reported_user_id,adoption_id,lost_found_id,volunteer_id,post_id,comment_id,message_id)=1),
  check(reported_user_id<>reporter_id),
  reason text not null check(length(btrim(reason)) between 5 and 2000),
  status text not null default 'open' check(status in ('open','reviewing','resolved','dismissed')),
  created_at timestamptz not null default now()
);
create index reports_queue_idx on public.reports(status,created_at);
create index reports_author_idx on public.reports(reporter_id);
create index reports_user_idx on public.reports(reported_user_id);
create index reports_adoption_idx on public.reports(adoption_id);
create index reports_lost_idx on public.reports(lost_found_id);
create index reports_volunteer_idx on public.reports(volunteer_id);
create index reports_post_idx on public.reports(post_id);
create index reports_comment_idx on public.reports(comment_id);
create index reports_message_idx on public.reports(message_id);

-- Supabase kurulumlarının varsayılan GRANT ayarları farklı olabilir.
do $$
declare t text;
begin
  foreach t in array array[
    'pets','adoption_listings','adoption_applications','lost_found_listings','favorites',
    'clinics','veterinarians','availability_slots','appointments','vaccinations','health_records',
    'medications','care_tasks','expenses','posts','comments','likes','follows','conversations',
    'conversation_members','messages','notifications','volunteer_listings','reports'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
  end loop;
end;
$$;
