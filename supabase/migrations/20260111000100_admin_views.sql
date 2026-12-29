-- Yalnız yayımlanan ilanlar açık toplamına dahildir. Başarılı sahiplendirmede
-- aynı hayvan bir kez sayılır. Ziyaret gerekçeleri ve sağlık bilgileri okunmaz.
create function public.admin_metrics() returns table(
 users_total bigint,adoptions bigint,lost bigint,volunteers bigint,adopted bigint,reunited bigint,
 vets bigint,shelters bigint,visits bigint,posts_total bigint,waiting bigint,complaints bigint)
language plpgsql stable security definer set search_path='' as $$
begin
 if not private.is_admin() then raise exception 'Yetki yok' using errcode='42501'; end if;
 return query select
 (select count(*) from public.profiles),
 (select count(*) from public.adoption_listings where status='open' and not moderated),
 (select count(*) from public.lost_found_listings where published and status='open' and not moderated),
 (select count(*) from public.volunteer_listings where status='open' and not moderated and (ends_at is null or ends_at>now()) and private.is_shelter(author_id)),
 (select count(distinct pet_id) from public.adoption_listings where status='adopted'),
 (select count(*) from public.lost_found_listings where status='resolved' and kind='lost'),
 (select count(*) from public.profiles where role='veterinarian'),
 (select count(*) from public.profiles where role='shelter'),
 (select count(*) from public.appointments),
 (select count(*) from public.posts),
 (select count(*) from public.role_requests where status='pending'),
 (select count(*) from public.reports where status in ('open','reviewing'));
end;
$$;
create function public.admin_trend() returns table(month date,accounts bigint,visits bigint,posts bigint)
language plpgsql stable security definer set search_path='' as $$
declare current_month timestamp:=date_trunc('month',now() at time zone 'Europe/Istanbul');
begin
 if not private.is_admin() then raise exception 'Yetki yok' using errcode='42501'; end if;
 return query with months as (
 select m::date d, m at time zone 'Europe/Istanbul' first_day,
 (m+interval '1 month') at time zone 'Europe/Istanbul' next_day
 from generate_series(current_month-interval '5 months',current_month,interval '1 month') m)
 select d,(select count(*) from public.profiles where created_at>=first_day and created_at<next_day),
 (select count(*) from public.appointments where created_at>=first_day and created_at<next_day),
 (select count(*) from public.posts where created_at>=first_day and created_at<next_day)
 from months order by d;
end;
$$;
create index admin_profile_time on public.profiles(created_at);
create index admin_visit_time on public.appointments(created_at);

-- Sabit sütunlar ve izin verilen kaynaklar. Şikâyet hedeflerinden mesaj
-- gövdesine, özel profillere veya sağlık verilerine geçiş yoktur.
create function public.admin_rows(p_section text,p_term text default '',p_state text default '',
 p_category text default '',p_sort text default 'new',p_page int default 1)
returns table(id uuid,kind text,title text,subtitle text,details text,category text,state text,
 created_at timestamptz,target_id uuid,media text,total bigint)
language plpgsql stable security definer set search_path='' as $$
declare needle text:=lower(translate(btrim(p_term),'İI','ii'));
begin
 if not private.is_admin() then raise exception 'Yetki yok' using errcode='42501'; end if;
 if p_section not in ('kullanicilar','ilanlar','sikayetler','icerikler','dogrulama','kayitlar')
 or length(p_term)>100 or p_sort not in ('new','old','az','za') or p_page not between 1 and 10000
 then raise exception 'Geçersiz sorgu' using errcode='22023'; end if;
 return query with items(rid,k,t,s,d,c,st,dt,ref,pic) as (
 select p.id,'profiles',p.display_name,coalesce(u.email::text,'E-posta yok'),
 case when u.email_confirmed_at is null then 'E-posta doğrulanmadı' else 'E-posta doğrulandı' end,
 p.role::text,case when p.suspended_at is null then 'active' else 'suspended' end,p.created_at,null::uuid,null::text
 from public.profiles p join auth.users u on u.id=p.id where p_section='kullanicilar'
 union all
 select a.id,'adoption_listings',a.title,a.city||' · '||u.display_name,a.description,
 'adoption_listings',case when a.moderated then 'held' when a.status='open' then 'visible' else a.status end,
 a.created_at,a.owner_id,case when a.photo_path is not null then 'pet-photos/'||a.photo_path end
 from public.adoption_listings a join public.profiles u on u.id=a.owner_id
 where p_section='ilanlar' and a.status<>'draft'
 union all
 select l.id,'lost_found_listings',l.title,l.city||' · '||u.display_name,l.description,
 case when l.kind='lost' then 'lost' else 'found' end,
 case when l.moderated then 'held' when l.status='open' then 'visible' when l.status='resolved' then 'reunited' else l.status end,
 l.created_at,l.author_id,case when l.photo_path is not null then 'pet-photos/'||l.photo_path end
 from public.lost_found_listings l join public.profiles u on u.id=l.author_id where p_section='ilanlar' and l.published
 union all
 select v.id,'volunteer_listings',v.title,v.city||' · '||v.shelter_name,v.description,
 'volunteer_listings',case when v.moderated then 'held' when v.status='closed' or v.ends_at<=now() or not private.is_shelter(v.author_id) then 'closed' else 'visible' end,
 v.created_at,v.author_id,null from public.volunteer_listings v where p_section='ilanlar'
 union all
 select r.id,'reports',r.reason,'Bildiren · '||p.display_name,
 case when r.message_id is not null then 'Mesaj içeriği özeldir. Yalnız şikâyet gerekçesi gösterilir.'
 else 'İlgili kaydı inceleyip karar verin.' end,
 case when r.post_id is not null then 'posts' when r.comment_id is not null then 'comments'
 when r.adoption_id is not null then 'adoption_listings' when r.lost_found_id is not null then 'lost_found_listings'
 when r.volunteer_id is not null then 'volunteer_listings' when r.reported_user_id is not null then 'profiles' else 'messages' end,
 r.status,r.created_at,coalesce(r.post_id,r.comment_id,r.adoption_id,r.lost_found_id,r.volunteer_id,r.reported_user_id),null
 from public.reports r join public.profiles p on p.id=r.reporter_id where p_section='sikayetler'
 union all
 select x.id,'posts',coalesce(nullif(left(x.body,100),''),'Medya gönderisi'),p.display_name||' · '||x.topic,x.body,
 'posts',case when x.moderated then 'held' when x.hidden then 'reported' else 'visible' end,
 x.created_at,x.author_id,case when x.media_path is not null then 'post-media/'||x.media_path end
 from public.posts x join public.profiles p on p.id=x.author_id where p_section='icerikler' and x.visibility<>'private'
 union all
 select x.id,'comments',left(x.body,100),p.display_name,x.body,'comments',
 case when x.moderated then 'held' when x.hidden then 'reported' else 'visible' end,
 x.created_at,x.author_id,null from public.comments x join public.profiles p on p.id=x.author_id
 join public.posts parent on parent.id=x.post_id where p_section='icerikler' and parent.visibility<>'private'
 union all
 select r.id,'role_requests',r.applicant_name,r.applicant_email,r.institution||' · Kayıt no. '||r.reference_code,
 r.requested_role::text,r.status,r.created_at,r.applicant_id,null
 from public.role_requests r where p_section='dogrulama'
 union all
 select a.id,'admin_events',coalesce(p.display_name,'Eski yönetici'),a.target_id::text,a.reason,a.kind,a.operation,
 a.created_at,a.target_id,null from public.admin_events a left join public.profiles p on p.id=a.actor_id where p_section='kayitlar'
 ), matched as (
 select i.* from items i where (p_state='' or st=p_state or (p_state='pending_review' and st in ('open','reviewing')))
 and (p_category='' or c=p_category) and (needle='' or strpos(lower(translate(concat_ws(' ',t,s,d,rid::text,ref::text),'İI','ii')),needle)>0))
 select m.*,count(*) over() from matched m
 order by case when p_sort='az' then lower(m.t) end,
 case when p_sort='za' then lower(m.t) end desc,
 case when p_sort='old' then m.dt end,m.dt desc,m.rid,m.k
 limit 10 offset (p_page-1)*10;
end;
$$;
revoke all on function public.admin_metrics,public.admin_trend,public.admin_rows from public,anon;
grant execute on function public.admin_metrics,public.admin_trend,public.admin_rows to authenticated;

-- Sadece denetlenebilir ilan veya gönderiye bağlanmış medyayı incele.
create function private.reviewable_media(b text,f text) returns boolean
language sql stable security definer set search_path='' as $$
 select private.is_admin() and (
 (b='post-media' and exists(select 1 from public.posts where visibility<>'private' and media_path=f))
 or (b='pet-photos' and (exists(select 1 from public.adoption_listings where status<>'draft' and photo_path=f)
 or exists(select 1 from public.lost_found_listings where published and photo_path=f))))
$$;
revoke all on function private.reviewable_media from public,anon;
grant execute on function private.reviewable_media to authenticated;
create policy admin_review_media on storage.objects for select to authenticated using(private.reviewable_media(bucket_id,name));
notify pgrst,'reload schema';
