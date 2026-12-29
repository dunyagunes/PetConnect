-- Sadece yerel test ortamı. Bütün işlemler son adımda geri alınır.
begin;
set local search_path=public,extensions;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users(id) select ('aa700000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1,4) n;
update profiles set role='veterinarian' where id in ('aa700000-0000-4000-8000-000000000002','aa700000-0000-4000-8000-000000000003');
insert into clinics(id,name,city,address) values('cc700000-0000-4000-8000-000000000001','Test Randevu','İzmir','Test adresi');
insert into veterinarians(profile_id,clinic_id,public_name)
 select id,'cc700000-0000-4000-8000-000000000001','Test Hekim '||right(id::text,1) from profiles
 where id in ('aa700000-0000-4000-8000-000000000002','aa700000-0000-4000-8000-000000000003');
insert into pets(id,owner_id,name,species) values
 ('bb700000-0000-4000-8000-000000000001','aa700000-0000-4000-8000-000000000001','Tarçın','Kedi'),
 ('bb700000-0000-4000-8000-000000000004','aa700000-0000-4000-8000-000000000004','Pamuk','Köpek');
insert into availability_slots(id,veterinarian_id,starts_at,ends_at) values
 ('dd700000-0000-4000-8000-000000000002','aa700000-0000-4000-8000-000000000002',now()+interval '1 hour',now()+interval '2 hours'),
 ('dd700000-0000-4000-8000-000000000003','aa700000-0000-4000-8000-000000000003',now()+interval '90 minutes',now()+interval '2 hours');
select is((select count(*) from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename in ('appointments','vet_calendar_versions')),2::bigint,'İki canlı yayın etkin');
select is((select count(*) from pg_class where relnamespace='public'::regnamespace and relrowsecurity and relname in ('vet_hours','appointment_reviews','vet_calendar_versions')),3::bigint,'Ek tabloların tamamında RLS etkin');

set local role anon;
select is((select count(*) from vet_directory('aa700000-0000-4000-8000-000000000002')),0::bigint,'Yayın izni olmayan hekim ziyaretçiye görünmez');
select throws_ok('select * from my_visits()','42501',null,'Ziyaretçi hasta listesi alamaz');
set local role authenticated;
set local request.jwt.claim.sub='aa700000-0000-4000-8000-000000000004';
select throws_ok($$select configure_vet('Test','Genel','',true,'[]')$$,'42501',null,'Üye kendisini hekim yapamaz');
select throws_ok($$select set_slot_open('dd700000-0000-4000-8000-000000000002',false)$$,'42501',null,'Üye saati kapatamaz');
set local request.jwt.claim.sub='aa700000-0000-4000-8000-000000000002';
select configure_vet('Test Hekim','İç hastalıkları','Klinik',true,'[{"weekday":1,"opens":"09:00","closes":"18:00"}]');
select is((select jsonb_array_length(hours) from vet_directory(auth.uid(),'ic hastaliklari','izmir')),1,'Türkçe arama ve çalışma saatleri');
select throws_ok($$insert into availability_slots(starts_at,ends_at) values(now()+interval '75 minutes',now()+interval '3 hours')$$,'23P01',null,'Hekim çakışan saat yayımlayamaz');
select set_slot_open('dd700000-0000-4000-8000-000000000002',false);
set local request.jwt.claim.sub='aa700000-0000-4000-8000-000000000001';
select throws_ok($$insert into appointments(slot_id,pet_id,reason) values('dd700000-0000-4000-8000-000000000002','bb700000-0000-4000-8000-000000000001','Kontrol')$$,'42501',null,'Kapalı saat rezerve edilemez');
set local request.jwt.claim.sub='aa700000-0000-4000-8000-000000000002';
select set_slot_open('dd700000-0000-4000-8000-000000000002',true);
select set_config('test.revision',(select revision::text from vet_calendar_versions where vet_id=auth.uid()),true);
set local request.jwt.claim.sub='aa700000-0000-4000-8000-000000000001';
insert into appointments(slot_id,pet_id,reason) values('dd700000-0000-4000-8000-000000000002','bb700000-0000-4000-8000-000000000001','Kontrol');
select is((select count(*) from free_times('aa700000-0000-4000-8000-000000000002',(now() at time zone 'Europe/Istanbul')::date)),0::bigint,'Talep gelince saat listeden kalkar');
select ok((select revision>current_setting('test.revision')::bigint from vet_calendar_versions where vet_id='aa700000-0000-4000-8000-000000000002'),'Takvim sürümü değişti');
select throws_ok($$update appointments set status='confirmed'$$,'42501',null,'Sahip kendisini onaylayamaz');
select throws_ok($$insert into appointments(slot_id,pet_id,reason) values('dd700000-0000-4000-8000-000000000003','bb700000-0000-4000-8000-000000000001','Kontrol')$$,'23P01',null,'Hayvan farklı hekimde çakışan randevu alamaz');
select throws_ok($$insert into appointment_reviews(appointment_id,rating,body) select id,5,'İyi' from appointments$$,'42501',null,'Bekleyen talep değerlendirilemez');
set local request.jwt.claim.sub='aa700000-0000-4000-8000-000000000004';
select is((select count(*) from my_visits()),0::bigint,'Diğer üye randevuyu okuyamaz');
select throws_ok($$insert into appointments(slot_id,pet_id,reason) values('dd700000-0000-4000-8000-000000000002','bb700000-0000-4000-8000-000000000004','Kontrol')$$,'42501',null,'İkinci sahip aynı saati alamaz');
set local request.jwt.claim.sub='aa700000-0000-4000-8000-000000000003';
select is((select count(*) from my_visits(true)),0::bigint,'Klinikteki diğer hekim hasta kaydını göremez');
set local request.jwt.claim.sub='aa700000-0000-4000-8000-000000000002';
select is((select can_read from my_visits(true)),false,'Talep sağlık erişimi vermez');
select ok(exists(select 1 from notifications n join appointments a on a.id=n.appointment_id
 where n.topic='appointment' and n.for_vet=true and a.status='requested'),'Randevu bağlantısı doğru alıcıda (hekim)');

select throws_ok($$select set_slot_open('dd700000-0000-4000-8000-000000000002',false)$$,'42501',null,'Ayrılmış saat kapatılamaz');
update appointments set status='rejected';
select ok((select next_free is not null from vet_directory(auth.uid())),'Ret sonrası saat açılır');
set local request.jwt.claim.sub='aa700000-0000-4000-8000-000000000001';
insert into appointments(slot_id,pet_id,reason) values('dd700000-0000-4000-8000-000000000002','bb700000-0000-4000-8000-000000000001','Kontrol');
set local request.jwt.claim.sub='aa700000-0000-4000-8000-000000000002';
update appointments set status='confirmed' where status='requested';
select throws_ok($$update appointments set status='completed' where status='confirmed'$$,'42501',null,'Başlamamış randevu tamamlanamaz');
set local request.jwt.claim.sub='aa700000-0000-4000-8000-000000000001';

select ok(exists(select 1 from notifications n join appointments a on a.id=n.appointment_id
 where n.topic='appointment' and n.for_vet=false and a.status='confirmed'),'Randevu bağlantısı doğru alıcıda (sahip)');
update appointments set status='cancelled' where status='confirmed';
select ok((select next_free is not null from vet_directory('aa700000-0000-4000-8000-000000000002')),'İptal sonrası saat açılır');
insert into appointments(slot_id,pet_id,reason,share_health) values('dd700000-0000-4000-8000-000000000002','bb700000-0000-4000-8000-000000000001','Kontrol',true);
reset role;
update clinics set active=false where id='cc700000-0000-4000-8000-000000000001';
set local role authenticated;
set local request.jwt.claim.sub='aa700000-0000-4000-8000-000000000002';
select is((select count(*) from my_visits(true)),0::bigint,'Klinik pasifse hekim erişemez');
with changed as (update appointments set status='confirmed' where status='requested' returning id)
select is(count(*),0::bigint,'Pasif klinik onay veremez') from changed;
reset role;
update clinics set active=true where id='cc700000-0000-4000-8000-000000000001';
set local role authenticated;
update appointments set status='confirmed' where status='requested';
select ok((select can_read from my_visits(true,stage=>'confirmed')),'Süre içinde açık sağlık izni geçerli');

-- Ziyaretin başlama anını yalnız test oturumunda geçmişe al.
reset role;
set local request.jwt.claim.sub='aa700000-0000-4000-8000-000000000001';
update availability_slots set starts_at=now()-interval '10 minutes' where id='dd700000-0000-4000-8000-000000000002';
update appointments set visit_span=tstzrange(now()-interval '10 minutes',now()+interval '2 hours','[)') where slot_id='dd700000-0000-4000-8000-000000000002';
set local role authenticated;
set local request.jwt.claim.sub='aa700000-0000-4000-8000-000000000002';
update appointments set status='completed' where status='confirmed';
select is((select can_read from my_visits(true,stage=>'completed')),false,'Tamamlandığında randevu izni biter');
set local request.jwt.claim.sub='aa700000-0000-4000-8000-000000000001';
insert into appointment_reviews(appointment_id,rating,body) select id,5,'İyi' from appointments where status='completed';
select throws_ok($$insert into appointment_reviews(appointment_id,rating,body) select id,4,'İyi' from appointments where status='completed'$$,'23505',null,'Aynı randevuda tek yorum');
set local request.jwt.claim.sub='aa700000-0000-4000-8000-000000000004';
select is((select count(*) from appointment_reviews),0::bigint,'Diğer üye yorumun randevu kimliğini okuyamaz');
reset role;
set local request.jwt.claim.sub='';
set local role anon;
select is((select stars from vet_directory('aa700000-0000-4000-8000-000000000002')),5::numeric,'Yayımlanmış profilin ortalaması görünür');
select is((select array_agg(k order by k) from vet_feedback('aa700000-0000-4000-8000-000000000002') r,lateral jsonb_object_keys(to_jsonb(r)) k),array['body','created_at','rating'],'Yorumda kimlik alanları yok');
select * from finish();
rollback;
