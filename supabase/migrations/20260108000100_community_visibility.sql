-- Soru mutlaka metin içerir. Diğer gönderiler sadece görsel veya video da taşıyabilir.
alter table public.posts drop constraint posts_body_check,
 add constraint posts_body_check check(length(body)<=5000 and
  (body ~ '[^[:space:]]' or (media_path is not null and not question)));

-- Artık okunamayan bir gönderiye giden bağlantı bildirim merkezinde de gösterilmez.
alter policy notifications_read on public.notifications using(recipient_id=auth.uid()
 and (social_post_id is null or private.visible_social_post(social_post_id))
 and (social_actor_id is null or private.social_allowed(social_actor_id)));

-- Ardı ardına beğenip geri alma veya yeniden takip etme bildirimleri çoğaltmasın.
create function private.clear_reaction() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='follows' then
  delete from public.notifications where kind='social' and social_post_id is null
    and social_actor_id=old.follower_id and recipient_id=old.following_id;
 elsif old.post_id is not null then
  delete from public.notifications where kind='social' and social_post_id=old.post_id
    and social_actor_id=old.user_id and body like '% gönderini beğendi.';
 end if;
 return null;
end;
$$;
revoke all on function private.clear_reaction from public,anon,authenticated;
create trigger like_removed after delete on public.likes for each row execute function private.clear_reaction();
create trigger follow_removed after delete on public.follows for each row execute function private.clear_reaction();
notify pgrst,'reload schema';
