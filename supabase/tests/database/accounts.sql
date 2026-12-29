begin;
set local search_path=public,extensions;
create extension if not exists pgtap with schema extensions;
select plan(7);
insert into auth.users (id, raw_user_meta_data) values
('12345678-1111-4000-a000-000000000001','{"role":"admin","display_name":"Deniz"}'),
('12345678-1111-4000-a000-000000000002','{}');
set local role authenticated;
set local request.jwt.claim.sub = '12345678-1111-4000-a000-000000000001';
select is((select count(*) from public.profiles),1::bigint,'Yalnızca kendi profilini görür');
select is((select role::text from public.profiles),'owner','Metadata rol veremez');
select throws_ok($$update public.profiles set role='admin'$$,'42501',null,'Rol değişikliği engellenir');
select lives_ok($$update public.profiles set display_name='Ela'$$,'Ad değiştirilebilir');
select is((select display_name from public.profiles),'Ela','Yeni ad saklanır');
reset role;
select is((select display_name from public.profiles where id='12345678-1111-4000-a000-000000000002'),'Pati Dostu','Başka hesap değişmedi');
set local role anon;
select throws_ok($$select * from public.profiles$$,'42501',null,'Anonim erişim engellenir');
select * from finish();
rollback;
