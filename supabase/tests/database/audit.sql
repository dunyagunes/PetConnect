-- Yeni tabloları ve ayrıcalıklı fonksiyonları da denetle.
begin;
set local search_path=public,extensions;
create extension if not exists pgtap with schema extensions;
select plan(5);

select is_empty($$
  select relname from pg_class t
  where relnamespace='public'::regnamespace and relkind in ('r','p')
    and not relrowsecurity
    and not exists(select from pg_depend d where d.classid='pg_class'::regclass and d.objid=t.oid and d.deptype='e')
$$, 'Uygulama tablolarının tamamında RLS etkin');

select is_empty($$
  select relname from pg_class t
  where relnamespace='public'::regnamespace and relkind in ('r','p')
    and (has_table_privilege('authenticated',t.oid,'truncate') or has_table_privilege('anon',t.oid,'truncate'))
    and not exists(select from pg_depend d where d.classid='pg_class'::regclass and d.objid=t.oid and d.deptype='e')
$$, 'Uygulama rollerine tablo boşaltma yetkisi verilmemiş');

select is_empty($$
  select p.oid::regprocedure::text from pg_proc p
  where pronamespace in ('public'::regnamespace,'private'::regnamespace)
    and prosecdef and not coalesce('search_path=""'=any(proconfig),false)
    and not exists(select from pg_depend d where d.classid='pg_proc'::regclass and d.objid=p.oid and d.deptype='e')
$$, 'Uygulamanın SECURITY DEFINER fonksiyonları boş arama yolu kullanır');

select is((select count(*) from storage.buckets where id in
  ('avatars','pet-photos','post-media','health-documents','chat-photos')
  and not public and file_size_limit>0 and cardinality(allowed_mime_types)>0
  and not allowed_mime_types && array['image/svg+xml','text/html','*/*','image/*']),
  5::bigint,'Beş kova da özel ve boyut ile içerik türleri sınırlı');

select ok(not has_function_privilege('anon','private.run_reminders()','execute')
  and not has_function_privilege('authenticated','private.run_reminders()','execute'),
  'İstemci rolleri zamanlayıcıyı çağıramaz');
select * from finish();
rollback;
