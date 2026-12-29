-- İlan sohbetleri ve doğrudan mesajlar aynı iki kişilik görüşmeyi kullanır.
alter table public.conversations add column channel_key uuid not null default gen_random_uuid();
alter table public.conversation_members add column read_through bigint not null default 0 check(read_through>=0);
revoke update(last_read_at) on public.conversation_members from authenticated;
drop policy members_mark on public.conversation_members;

alter table public.messages drop constraint messages_body_check,
 add column photo_path text,
 add column client_id uuid default gen_random_uuid() not null,
 add column position_no bigint,
 add constraint message_content check(length(body)<=5000 and (body ~ '[^[:space:]]' or photo_path is not null)),
 add constraint message_photo_owner check(photo_path ~ ('^'||sender_id||'/'||conversation_id||'/[0-9a-f-]{36}\.webp$')),
 add constraint message_once unique(sender_id,client_id);
with numbered as (
 select id,row_number() over (partition by conversation_id order by created_at,id) as n from public.messages
) update public.messages m set position_no=numbered.n from numbered where numbered.id=m.id;
alter table public.messages alter column position_no set not null,alter column position_no set default 0,
 add constraint message_position unique(conversation_id,position_no);
create index chat_unread_idx on public.messages(conversation_id,sender_id,position_no);
create unique index chat_photo_idx on public.messages(photo_path) where photo_path is not null;
update public.conversation_members cm set read_through=coalesce((
 select max(m.position_no) from public.messages m where m.conversation_id=cm.conversation_id and m.created_at<=cm.last_read_at),0)
 where cm.last_read_at is not null;
grant insert(client_id,photo_path) on public.messages to authenticated;

-- Aynı odadaki gönderimler sıraya girer. İstemci sıra ve gönderen belirleyemez.
create function private.next_message() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.sender_id<>auth.uid() or not private.member_of(new.conversation_id) then
 raise exception 'Görüşme üyesi değilsin' using errcode='42501'; end if;
 perform 1 from public.conversations where id=new.conversation_id for update;
 if exists(select 1 from public.conversation_members cm where cm.conversation_id=new.conversation_id and not private.social_allowed(cm.user_id)) then
 raise exception 'İletişime kapalı' using errcode='42501'; end if;
 if new.photo_path is not null and not exists(select 1 from storage.objects o where o.bucket_id='chat-photos' and o.name=new.photo_path)
 then raise exception 'Fotoğraf bulunamadı' using errcode='42501'; end if;
 select coalesce(max(position_no),0)+1 into new.position_no from public.messages where conversation_id=new.conversation_id;
 return new;
end;
$$;
create trigger assign_message_position before insert on public.messages for each row execute function private.next_message();

alter table public.notifications add column message_id uuid references public.messages on delete cascade,
 add column chat_id uuid references public.conversations on delete cascade;
create unique index notices_message on public.notifications(message_id) where message_id is not null;
create index notices_chat on public.notifications(chat_id,recipient_id) where chat_id is not null;
create or replace function private.notify_message() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.notifications(recipient_id,kind,body,chat_id,message_id)
 select cm.user_id,'message','Yeni bir mesajın var.',new.conversation_id,new.id
 from public.conversation_members cm where cm.conversation_id=new.conversation_id and cm.user_id<>new.sender_id;
 return new;
end;
$$;

create function public.mark_chat_read(p_room uuid,p_message uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare n bigint;
begin
 if not private.member_of(p_room) then return false; end if;
 select position_no into n from public.messages where id=p_message and conversation_id=p_room and sender_id<>auth.uid();
 if not found then return false; end if;
 update public.conversation_members set last_read_at=greatest(joined_at,now()),read_through=n
 where user_id=auth.uid() and conversation_id=p_room and read_through<n;
 if found then
 update public.notifications t set read_at=greatest(t.created_at,now()) from public.messages m
 where t.chat_id=p_room and t.recipient_id=auth.uid() and t.read_at is null and t.message_id=m.id and m.position_no<=n;
 end if;
 return true;
end;
$$;
create function public.open_chat(p_peer uuid) returns uuid language plpgsql security invoker set search_path='' as $$
declare room uuid;
begin
 if auth.uid() is null or p_peer=auth.uid() or not private.social_allowed(p_peer) then
 raise exception 'Mesajlaşılamıyor' using errcode='42501'; end if;
 insert into public.conversations(recipient_id) values(p_peer) on conflict do nothing;
 select id into room from public.conversations where
 (creator_id=auth.uid() and recipient_id=p_peer) or (creator_id=p_peer and recipient_id=auth.uid());
 return room;
end;
$$;

-- Ad arama yalnız toplulukta paylaşım yapmış kişileri ve mevcut sohbetleri listeler.
create function public.chat_people(term text) returns table(id uuid,display_name text,portrait text)
language sql stable security definer set search_path='' as $$
 select p.id,p.display_name,case when p.share_avatar then p.avatar_path end
 from public.profiles p where p.id<>auth.uid() and private.social_allowed(p.id)
 and length(btrim(term)) between 2 and 80
 and strpos(lower(translate(p.display_name,'İI','ii')),lower(translate(btrim(term),'İI','ii')))>0
 and (exists(select 1 from public.posts x where x.author_id=p.id and x.visibility<>'private' and not x.hidden)
 or exists(select 1 from public.conversations c where (creator_id=auth.uid() and recipient_id=p.id) or (creator_id=p.id and recipient_id=auth.uid())))
 order by p.display_name,p.id limit 20;
$$;
create function public.chat_rooms(term text default '',room uuid default null)
returns table(id uuid,peer uuid,display_name text,portrait text,preview text,latest timestamptz,
 last_sender uuid,unread bigint,seen bigint,peer_seen bigint,locked boolean,blocked_by_me boolean,channel_key uuid)
language sql stable security definer set search_path='' as $$
 select c.id,p.id,p.display_name,
 case when p.share_avatar and private.social_allowed(p.id) then p.avatar_path end,
 coalesce(nullif(m.body,''),case when m.photo_path is not null then 'Fotoğraf' else '' end),coalesce(m.created_at,c.created_at),m.sender_id,
 (select count(*) from public.messages x where x.conversation_id=c.id and x.sender_id=p.id and x.position_no>me.read_through),
 me.read_through,case when private.social_allowed(p.id) then other.read_through else 0 end,
 not private.social_allowed(p.id),exists(select 1 from public.social_blocks b where b.blocker_id=auth.uid() and b.target_id=p.id),c.channel_key
 from public.conversation_members me join public.conversations c on me.conversation_id=c.id
 join public.conversation_members other on other.conversation_id=c.id and other.user_id<>me.user_id
 join public.profiles p on other.user_id=p.id
 left join lateral(select a.body,a.created_at,a.sender_id,a.photo_path from public.messages a
 where a.conversation_id=c.id order by a.position_no desc limit 1) m on true
 where me.user_id=auth.uid() and (room is null or c.id=room)
 and (m.sender_id is not null or c.creator_id=auth.uid() or room=c.id)
 and (term='' or strpos(lower(translate(p.display_name,'İI','ii')),lower(translate(term,'İI','ii')))>0
 or exists(select 1 from public.messages x where x.conversation_id=c.id
 and strpos(lower(translate(x.body,'İI','ii')),lower(translate(term,'İI','ii')))>0))
 order by coalesce(m.created_at,c.created_at) desc,c.id;
$$;
create function public.chat_unread() returns bigint language sql stable security invoker set search_path='' as $$
 select count(*) from public.conversation_members cm join public.messages m on m.conversation_id=cm.conversation_id
 where cm.user_id=auth.uid() and m.sender_id<>cm.user_id and m.position_no>cm.read_through
 and private.social_allowed(m.sender_id);
$$;
revoke all on function public.chat_rooms,public.chat_people,public.open_chat,public.chat_unread,public.mark_chat_read from public,anon,authenticated;
grant execute on function public.chat_rooms,public.chat_people,public.open_chat,public.chat_unread,public.mark_chat_read to authenticated;

-- Yüklenen dosya mesaja bağlanana kadar yalnız gönderen erişebilir.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('chat-photos','chat-photos',false,4194304,array['image/webp']);
create policy chat_upload on storage.objects for insert to authenticated with check(
 bucket_id='chat-photos' and name ~ ('^'||auth.uid()||'/[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$')
 and exists(select 1 from public.conversation_members cm where cm.conversation_id::text=split_part(name,'/',2)
 and cm.user_id<>auth.uid() and private.social_allowed(cm.user_id)));
create policy chat_download on storage.objects for select to authenticated using(
 bucket_id='chat-photos' and (split_part(name,'/',1)=auth.uid()::text or exists(select 1 from public.messages m where m.photo_path=name)));
create policy chat_discard on storage.objects for delete to authenticated using(
 bucket_id='chat-photos' and split_part(name,'/',1)=auth.uid()::text and not exists(select 1 from public.messages m where m.photo_path=name));

-- Engelleme iki yönde de canlı oturum adresini yeniler. Eski anahtarla yeniden katılınamaz.
create function private.rotate_chat() returns trigger language plpgsql security definer set search_path='' as $$
declare a uuid:=coalesce(new.blocker_id,old.blocker_id); b uuid:=coalesce(new.target_id,old.target_id);
begin
 update public.conversations set channel_key=gen_random_uuid()
 where (creator_id=a and recipient_id=b) or (creator_id=b and recipient_id=a);
 return null;
end;
$$;
create trigger rotate_chat after insert or delete on public.social_blocks for each row execute function private.rotate_chat();
create function private.chat_channel(t text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.conversation_members me
 join public.conversations c on c.id=me.conversation_id
 where me.user_id=auth.uid() and t='dm:'||c.id||':'||c.channel_key
 and private.social_allowed(c.creator_id) and private.social_allowed(c.recipient_id));
$$;
revoke all on function private.next_message,private.chat_channel,private.rotate_chat from public,anon,authenticated;
grant execute on function private.chat_channel to authenticated;
create policy dm_receive on realtime.messages for select to authenticated
 using(extension in ('broadcast','presence') and (select private.chat_channel(realtime.topic())));
create policy dm_send on realtime.messages for insert to authenticated
 with check(extension in ('broadcast','presence') and (select private.chat_channel(realtime.topic())));
alter publication supabase_realtime add table public.conversations,public.conversation_members;
notify pgrst,'reload schema';
