begin;
set local search_path=public,extensions;
create extension if not exists pgtap with schema extensions;
select no_plan();
insert into auth.users(id,email,raw_user_meta_data) values
 ('10000000-0000-4000-a000-000000000001','vet@example.test','{"requested_role":"veterinarian","institution":"Test klinik","reference_code":"VET-01"}'),
 ('10000000-0000-4000-a000-000000000002','shelter@example.test','{"requested_role":"shelter","institution":"Test barınak","reference_code":"BAR-01"}'),
 ('10000000-0000-4000-a000-000000000003','normal@example.test','{"role":"admin","requested_role":"admin","institution":"Test","reference_code":"00"}'),
 ('10000000-0000-4000-a000-000000000004','admin@example.test','{}');
select is((select count(*) from role_requests where applicant_id::text like '10000000-0000-4000-a000-00000000000%'),0::bigint,'Doğrulama öncesi yöneticiye başvuru gelmez');
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-a000-000000000003';
select throws_ok($$insert into role_requests(requested_role,institution,reference_code) values ('shelter','Test','00')$$,'42501',null,'Doğrulanmayan hesap başvuramaz');
reset role;
update auth.users set email_confirmed_at=now() where id::text like '10000000-0000-4000-a000-00000000000%';
update profiles set role='admin' where id='10000000-0000-4000-a000-000000000004';
select is((select count(*) from role_requests where applicant_id::text like '10000000-0000-4000-a000-00000000000%'),2::bigint,'Yalnızca iki mesleki rol için talep oluşur');
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-a000-000000000003';
select is((select role::text from profiles),'owner','Metadata yönetici yetkisi vermez');
select is((select count(*) from role_requests),0::bigint,'Başkasının sicil bilgisi gizli');
select throws_ok($$insert into role_requests(requested_role,institution,reference_code) values ('admin','Test','00')$$,'42501',null,'Yönetici rolü istenemez');
select throws_ok($$insert into role_requests(requested_role,institution,reference_code,status) values ('shelter','Test','00','approved')$$,'42501',null,'Başvuran onay bilgisi gönderemez');
set local request.jwt.claim.sub='10000000-0000-4000-a000-000000000001';
select is((select role::text from profiles),'owner','Bekleyen hesap hayvan sahibi kalır');
select throws_ok($$insert into role_requests(requested_role,institution,reference_code) values ('shelter','Test','00')$$,'23505',null,'Aynı anda tek başvuru');
with changed as(update role_requests set status='approved' returning id)
select is((select count(*) from changed),0::bigint,'Kendi başvurusunu onaylayamaz');
select throws_ok($$update profiles set role='veterinarian'$$,'42501',null,'Doğrudan rol güncellenemez');
set local request.jwt.claim.sub='10000000-0000-4000-a000-000000000004';
select throws_ok($$update role_requests set requested_role='admin'$$,'42501',null,'Yönetici bile hedef rolü değiştiremez');
update role_requests set status='approved' where applicant_id='10000000-0000-4000-a000-000000000001';
update role_requests set status='rejected' where applicant_id='10000000-0000-4000-a000-000000000002';
select is((select count(*) from role_requests where reviewed_by=auth.uid() and reviewed_at is not null),2::bigint,'Karar veren ve tarih saklanır');
with changed as(update role_requests set status='rejected' where applicant_id='10000000-0000-4000-a000-000000000001' returning id)
select is((select count(*) from changed),0::bigint,'Sonuçlanmış başvuru yeniden işlenemez');
set local request.jwt.claim.sub='10000000-0000-4000-a000-000000000001';
select is((select role::text from profiles),'veterinarian','Onay etkin rolü değiştirir');
select is((select count(*) from notifications where kind='system'),1::bigint,'Onay bildirimi kişiye özel');
set local request.jwt.claim.sub='10000000-0000-4000-a000-000000000002';
select is((select role::text from profiles),'owner','Ret yetki vermez');
select lives_ok($$insert into role_requests(requested_role,institution,reference_code) values ('shelter','Test barınak','BAR-02')$$,'Ret sonrası yeniden başvurabilir');
set local request.jwt.claim.sub='10000000-0000-4000-a000-000000000004';
update role_requests set status='approved' where applicant_id='10000000-0000-4000-a000-000000000002';
set local request.jwt.claim.sub='10000000-0000-4000-a000-000000000002';
select is((select role::text from profiles),'shelter','Onaylanan barınak rolü etkin');
set local role anon;
select throws_ok($$select * from role_requests$$,'42501',null,'Anonim başvuru erişimi yok');
reset role;
select * from finish();
rollback;
