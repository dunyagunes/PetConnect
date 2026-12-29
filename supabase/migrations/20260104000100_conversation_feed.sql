-- messages'ın birleşik dış anahtarı conversation_members'ı gösterir.
-- Alıcı ve gönderen aynı son mesaja ve aynı sıralamaya ulaşır.
create function public.conversation_feed()
returns table (id uuid,body text,sender_id uuid,created_at timestamptz)
language sql stable security invoker set search_path='' as $$
 select c.id,m.body,m.sender_id,m.created_at
 from public.conversations c
 cross join lateral (
   select x.body,x.sender_id,x.created_at from public.messages x
   where x.conversation_id=c.id order by x.created_at desc,x.id desc limit 1
 ) m
 where auth.uid() in (c.creator_id,c.recipient_id)
 order by m.created_at desc,c.id;
$$;
revoke all on function public.conversation_feed() from public,anon;
grant execute on function public.conversation_feed() to authenticated;
notify pgrst,'reload schema';
