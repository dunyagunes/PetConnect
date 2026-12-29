-- Topluluk paylaşımı üyelerle başlar. Önceki gönderilerin görünürlüğü korunur.
alter table public.posts drop constraint posts_check, drop constraint posts_visibility_check,
 add constraint posts_path check(media_path ~ ('^'||author_id||'/[a-f0-9-]{36}\.(jpg|png|webp|mp4|webm)$')),
 add constraint posts_visibility_check check(visibility in ('private','members','public')),
 add column topic text not null default 'Günlük' check(topic in ('Günlük','Beslenme','Bakım','Eğitim','Sağlık','Oyun')),
 add column question boolean not null default false,
 add column hidden boolean not null default false,
 add column edited_at timestamptz;
alter table public.comments add column hidden boolean not null default false;
alter table public.profiles add column social_bio text check(length(social_bio)<=240),
 add column share_avatar boolean not null default false;
grant update(social_bio,share_avatar) on public.profiles to authenticated;
grant insert(topic,question),update(topic,question) on public.posts to authenticated;
create index social_topics on public.posts(topic,created_at desc,id) where not hidden;
create index social_questions on public.posts(created_at desc,id) where question and not hidden;
update storage.buckets set allowed_mime_types=array['image/jpeg','image/png','image/webp','video/mp4','video/webm']
 where id='post-media';
create policy community_video on storage.objects for insert to authenticated with check(
 bucket_id='post-media' and name ~ ('^'||auth.uid()||'/[a-f0-9-]{36}\.(mp4|webm)$'));

create table public.social_blocks(
 blocker_id uuid not null default auth.uid() references public.profiles on delete cascade,
 target_id uuid not null references public.profiles on delete cascade,
 created_at timestamptz not null default now(),primary key(blocker_id,target_id), check(blocker_id<>target_id));
create index blocks_target on public.social_blocks(target_id);
create table public.saved_posts(
 user_id uuid not null default auth.uid() references public.profiles on delete cascade,
 post_id uuid not null references public.posts on delete cascade,
 created_at timestamptz not null default now(), primary key(user_id,post_id));
create index saved_target on public.saved_posts(post_id);
create table public.social_versions(
 post_id uuid primary key references public.posts on delete cascade, revision bigint not null default 0);
alter table public.social_blocks enable row level security;
alter table public.saved_posts enable row level security;
alter table public.social_versions enable row level security;
revoke all on public.social_blocks,public.saved_posts,public.social_versions from public,anon,authenticated;
grant select,insert(target_id),delete on public.social_blocks to authenticated;
grant select,insert(post_id),delete on public.saved_posts to authenticated;
grant select on public.social_versions to authenticated,anon;
create policy own_blocks on public.social_blocks for all to authenticated
 using(blocker_id=auth.uid()) with check(blocker_id=auth.uid());
create function private.social_allowed(other uuid) returns boolean stable language sql security definer set search_path='' as $$
 select not exists(select 1 from public.social_blocks b where
 (b.blocker_id=auth.uid() and b.target_id=other) or (b.blocker_id=other and b.target_id=auth.uid()));
$$;
create function private.social_visible(owner_id uuid,audience text,removed boolean) returns boolean
 stable language sql security definer set search_path='' as $$
 select not removed and (audience='public' or (audience='members' and auth.uid() is not null) or owner_id=auth.uid())
 and private.social_allowed(owner_id);
$$;
revoke all on function private.social_allowed,private.social_visible from public,anon,authenticated;
grant execute on function private.social_allowed,private.social_visible to authenticated;
drop policy posts_self on public.posts;
alter policy posts_members on public.posts using(private.social_visible(author_id,visibility,hidden));
create policy posts_insert on public.posts for insert to authenticated with check(author_id=auth.uid() and not hidden);
create policy posts_edit on public.posts for update to authenticated using(author_id=auth.uid() and not hidden)
 with check(author_id=auth.uid() and not hidden);
create policy posts_remove on public.posts for delete to authenticated using(author_id=auth.uid());
create policy saved_owner on public.saved_posts for all to authenticated
 using(user_id=auth.uid() and exists(select 1 from public.posts where id=post_id))
 with check(user_id=auth.uid() and exists(select 1 from public.posts where id=post_id));
alter policy comments_read on public.comments using(not hidden and private.social_allowed(author_id)
 and exists(select 1 from public.posts where id=post_id));
alter policy comments_edit on public.comments using(not hidden and author_id=auth.uid()
 and exists(select 1 from public.posts where id=post_id));
alter policy likes_read on public.likes using(private.social_allowed(user_id) and
 (exists(select 1 from public.posts where id=likes.post_id) or exists(select 1 from public.comments where id=likes.comment_id)));
alter policy follows_create on public.follows with check(follower_id=auth.uid() and private.social_allowed(following_id));
alter policy follows_read on public.follows using(auth.uid() in (follower_id,following_id)
 and private.social_allowed(follower_id) and private.social_allowed(following_id));
alter policy conversations_create on public.conversations with check(creator_id=auth.uid() and private.social_allowed(recipient_id));
-- Özel mesaj gönderen ilan RPC'leri de bu denetimden geçer.
create function private.check_blocked_message() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.conversation_members m join public.social_blocks b
 on (b.blocker_id=m.user_id and b.target_id=new.sender_id) or (b.target_id=m.user_id and b.blocker_id=new.sender_id)
 where m.conversation_id=new.conversation_id) then raise exception 'İletişime kapalı' using errcode='42501'; end if;
 return new;
end;
$$;
create trigger blocked_message before insert on public.messages for each row execute function private.check_blocked_message();

create function private.visible_social_post(target uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.posts p where p.id=target and private.social_visible(p.author_id,p.visibility,p.hidden));
$$;
create function private.public_post_image(path text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.posts p where p.media_path=path and p.visibility='public' and not p.hidden);
$$;
create function private.shared_avatar(path text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles p where p.avatar_path=path and p.share_avatar and private.social_allowed(p.id));
$$;
revoke all on function private.visible_social_post,private.public_post_image,private.shared_avatar from public,anon,authenticated;
grant execute on function private.visible_social_post to anon,authenticated;
grant execute on function private.public_post_image to anon;
grant execute on function private.shared_avatar to authenticated;
create policy community_public_media on storage.objects for select to anon using(bucket_id='post-media' and private.public_post_image(name));
create policy community_avatars on storage.objects for select to authenticated using(bucket_id='avatars' and private.shared_avatar(name));
create policy social_updates on public.social_versions for select to anon,authenticated using(private.visible_social_post(post_id));
insert into public.social_versions(post_id) select id from public.posts;
alter publication supabase_realtime add table public.social_versions;

alter table public.notifications drop constraint notifications_kind_check,
 add constraint notifications_kind_check check(kind in ('message','application','appointment','care','system','sighting','social')),
 add column social_post_id uuid references public.posts on delete cascade,
 add column social_actor_id uuid references public.profiles on delete cascade;
create index notices_actor on public.notifications(social_actor_id) where social_actor_id is not null;
create index notices_social_post on public.notifications(social_post_id) where social_post_id is not null;
create function private.remove_connections() returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from public.follows where (follower_id=new.blocker_id and following_id=new.target_id)
 or (following_id=new.blocker_id and follower_id=new.target_id);
 delete from public.notifications where kind='social' and ((recipient_id=new.blocker_id and social_actor_id=new.target_id)
 or (recipient_id=new.target_id and social_actor_id=new.blocker_id));
 return new;
end;
$$;
create trigger remove_connections after insert on public.social_blocks for each row execute function private.remove_connections();
create function private.social_event() returns trigger language plpgsql security definer set search_path='' as $$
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
  insert into public.notifications(recipient_id,kind,body,social_post_id,social_actor_id)
    select recipient,'social',p.display_name||action_text,target,actor from public.profiles p where p.id=actor;
 end if;
 return null;
end;
$$;
create trigger post_event after insert or update on public.posts for each row execute function private.social_event();
create trigger comment_event after insert or update or delete on public.comments for each row execute function private.social_event();
create trigger like_event after insert or delete on public.likes for each row execute function private.social_event();
create trigger follow_event after insert on public.follows for each row execute function private.social_event();
create function private.stamp_post() returns trigger language plpgsql set search_path='' as $$
begin new.edited_at:=clock_timestamp();return new;end;
$$;
create trigger stamp_post before update of body,media_path,visibility,topic,question on public.posts for each row execute function private.stamp_post();
revoke all on function private.check_blocked_message,private.social_event,private.stamp_post,private.remove_connections from public,anon,authenticated;

-- Akış, profil ve keşfet aynı görünürlük ve engelleme kurallarını kullanır.
create function public.social_feed(p_mode text default 'new',p_topic text default '',p_term text default '',
 p_author uuid default null,p_id uuid default null,p_format text default '')
returns table(id uuid,author_id uuid,display_name text,portrait text,body text,media_path text,visibility text,
 topic text,question boolean,created_at timestamptz,edited_at timestamptz,hearts bigint,replies bigint,
 liked boolean,saved boolean,following boolean)
language sql stable security definer set search_path='' as $$
 select p.id,p.author_id,u.display_name,case when auth.uid() is not null and u.share_avatar then u.avatar_path end,
 p.body,p.media_path,p.visibility,p.topic,p.question,p.created_at,p.edited_at,l.total,c.total,
 coalesce(l.liked,false),s.post_id is not null,f.following_id is not null
 from public.posts p join public.profiles u on u.id=p.author_id
 left join public.saved_posts s on s.post_id=p.id and s.user_id=auth.uid()
 left join public.follows f on f.following_id=p.author_id and f.follower_id=auth.uid()
 cross join lateral(select count(*) total,bool_or(x.user_id=auth.uid()) liked from public.likes x
   where x.post_id=p.id and private.social_allowed(x.user_id)) l
 cross join lateral(select count(*) total from public.comments y where y.post_id=p.id and not y.hidden and private.social_allowed(y.author_id)) c
 where private.social_visible(p.author_id,p.visibility,p.hidden) and (p_id is null or p.id=p_id)
 and (p_author is null or p.author_id=p_author)
 and (p_topic='' or p.topic=p_topic)
 and (p_term='' or strpos(lower(translate(p.body||' '||u.display_name,'İI','ii')),lower(translate(p_term,'İI','ii')))>0)
 and (p_format='' or (p_format='text' and p.media_path is null)
 or (p_format='photo' and p.media_path ~ '\.(jpg|png|webp)$') or (p_format='video' and p.media_path ~ '\.(webm|mp4)$'))
 and (p_mode<>'saved' or s.post_id is not null) and (p_mode<>'following' or f.following_id is not null)
 and (p_mode<>'questions' or p.question) and (p_mode not in ('popular','discover') or p.visibility<>'private')
 order by case when p_mode='popular' then l.total+c.total*2 end desc,
 case when p_mode='saved' then s.created_at end desc,p.created_at desc,p.id;
$$;
create function public.social_profile(target uuid)
returns table(id uuid,display_name text,portrait text,bio text,followers bigint,following bigint,followed boolean)
language sql stable security definer set search_path='' as $$
 select p.id,p.display_name,case when p.share_avatar then p.avatar_path end,p.social_bio,
 (select count(*) from public.follows where following_id=p.id and private.social_allowed(follower_id)),
 (select count(*) from public.follows where follower_id=p.id and private.social_allowed(following_id)),
 exists(select 1 from public.follows where follower_id=auth.uid() and following_id=p.id)
 from public.profiles p where p.id=target and private.social_allowed(p.id);
$$;
create function public.social_replies(target uuid)
returns table(id uuid,author_id uuid,display_name text,portrait text,body text,created_at timestamptz)
language sql stable security definer set search_path='' as $$
 select c.id,c.author_id,u.display_name,case when u.share_avatar then u.avatar_path end,c.body,c.created_at
 from public.comments c join public.profiles u on c.author_id=u.id
 where c.post_id=target and not c.hidden and private.visible_social_post(target) and private.social_allowed(c.author_id)
 order by c.created_at desc,c.id;
$$;
create function public.blocked_people() returns table(id uuid,display_name text) language sql stable security definer set search_path='' as $$
 select p.id,p.display_name from public.social_blocks b join public.profiles p on p.id=b.target_id
 where b.blocker_id=auth.uid() order by b.created_at desc,b.target_id;
$$;
revoke all on function public.social_feed,public.social_profile,public.social_replies,public.blocked_people from public,anon,authenticated;
grant execute on function public.social_feed to anon,authenticated;
grant execute on function public.social_profile,public.social_replies,public.blocked_people to authenticated;

-- Yalnız bildirilen içerik incelenir. Karar ve görünürlük değişikliği tek işlemdedir.
alter table public.reports add column decided_by uuid references public.profiles on delete set null, add column decided_at timestamptz;
create index reports_decider on public.reports(decided_by);
create function public.community_queue(p_state text) returns table(id uuid,reason text,status text,created_at timestamptz,
 post_id uuid,comment_id uuid,body text,media_path text,hidden boolean,author_name text)
language sql stable security definer set search_path='' as $$
 select r.id,r.reason,r.status,r.created_at,r.post_id,r.comment_id,coalesce(c.body,p.body),p.media_path,coalesce(c.hidden,p.hidden),u.display_name
 from public.reports r left join public.posts p on p.id=r.post_id left join public.comments c on c.id=r.comment_id
 join public.profiles u on u.id=coalesce(p.author_id,c.author_id)
 where private.is_admin() and r.status=p_state order by r.created_at desc,r.id;
$$;
create function private.review_social_content() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.post_id is null and new.comment_id is null then return new; end if;
 if not private.is_admin() then raise exception 'İzin yok' using errcode='42501'; end if;
 new.decided_by:=auth.uid(); new.decided_at:=now();
 if new.status in ('resolved','dismissed') then
  if new.post_id is not null then
   perform 1 from public.posts where id=new.post_id for update;
   update public.posts set hidden=(new.status='resolved' or exists(select 1 from public.reports r
   where r.post_id=new.post_id and r.id<>new.id and r.status='resolved')) where id=new.post_id;
  else
   perform 1 from public.comments where id=new.comment_id for update;
   update public.comments set hidden=(new.status='resolved' or exists(select 1 from public.reports r
   where r.comment_id=new.comment_id and r.id<>new.id and r.status='resolved')) where id=new.comment_id;
  end if;
 elsif old.status in ('resolved','dismissed') then raise exception 'Geçersiz karar' using errcode='42501'; end if;
 return new;
end;
$$;
create trigger review_social_content before update of status on public.reports for each row execute function private.review_social_content();
create function private.reported_image(path text) returns boolean language sql stable security definer set search_path='' as $$
 select private.is_admin() and exists(select 1 from public.reports r join public.posts p on p.id=r.post_id where p.media_path=path)
$$;
create policy reported_media on storage.objects for select to authenticated using(bucket_id='post-media' and private.reported_image(name));
revoke all on function public.community_queue,private.review_social_content,private.reported_image from public,anon,authenticated;
grant execute on function public.community_queue,private.reported_image to authenticated;
notify pgrst,'reload schema';
