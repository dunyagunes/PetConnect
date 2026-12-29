-- Yalnızca test veritabanında pgTAP ile çalıştırın. Örneklerin tamamı geri alınır.
begin;
set local search_path=public,extensions;
create extension if not exists pgtap with schema extensions;
select no_plan();

select is((select count(*) from pg_class c join pg_namespace n on c.relnamespace=n.oid
  where n.nspname='public' and c.relrowsecurity and c.relname=any(array[
    'profiles','pets','adoption_listings','adoption_applications','lost_found_listings','favorites',
    'clinics','veterinarians','availability_slots','appointments','vaccinations','health_records',
    'medications','care_tasks','expenses','posts','comments','likes','follows','conversations',
    'conversation_members','messages','notifications','volunteer_listings','reports'
  ])),25::bigint,'25 tablonun tamamında RLS etkin');
select is((select count(*) from storage.buckets where id in
  ('avatars','pet-photos','post-media','health-documents') and not public
  and file_size_limit>0 and allowed_mime_types is not null),4::bigint,'Dört özel kova sınırlı');

insert into auth.users(id,raw_user_meta_data)
select ('aaaa0000-0000-4000-8000-00000000000'||n)::uuid,
       jsonb_build_object('display_name','TEST '||n)
from generate_series(1,5) n;
update profiles set role='veterinarian' where id='aaaa0000-0000-4000-8000-000000000003';
update profiles set role='admin' where id='aaaa0000-0000-4000-8000-000000000004';
update profiles set role='shelter' where id='aaaa0000-0000-4000-8000-000000000005';
insert into pets(id,owner_id,name,species) values
 ('bbbb0000-0000-4000-8000-000000000001','aaaa0000-0000-4000-8000-000000000001','Test Boncuk','Kedi'),
 ('bbbb0000-0000-4000-8000-000000000002','aaaa0000-0000-4000-8000-000000000002','Test Pati','Köpek');
insert into adoption_listings(id,owner_id,pet_id,title,description,city,status,photo_path)
values ('cccc0000-0000-4000-8000-000000000001','aaaa0000-0000-4000-8000-000000000001',
 'bbbb0000-0000-4000-8000-000000000001','Test ilanı','Yuva arıyor','Ankara','open',
 'aaaa0000-0000-4000-8000-000000000001/eeee0000-0000-4000-8000-000000000001.jpg');
insert into clinics(id,name,city,address) values
 ('dddd0000-0000-4000-8000-000000000001','Test Kliniği','Ankara','Test Sokağı 1');
insert into veterinarians(profile_id,clinic_id,public_name)
 values ('aaaa0000-0000-4000-8000-000000000003','dddd0000-0000-4000-8000-000000000001','Test Veteriner');
insert into availability_slots(id,veterinarian_id,starts_at,ends_at) values
 ('dddd0000-0000-4000-8000-000000000002','aaaa0000-0000-4000-8000-000000000003',
  now()+interval '1 hour',now()+interval '2 hours');
insert into posts(id,author_id,body,visibility,media_path) values
 ('eeee0000-0000-4000-8000-000000000001','aaaa0000-0000-4000-8000-000000000001','Test gönderisi','private',
 'aaaa0000-0000-4000-8000-000000000001/eeee0000-0000-4000-8000-000000000002.jpg');
insert into conversations(id,creator_id,recipient_id) values
 ('ffff0000-0000-4000-8000-000000000001','aaaa0000-0000-4000-8000-000000000001',
 'aaaa0000-0000-4000-8000-000000000002');

set local role authenticated;
set local request.jwt.claim.sub='aaaa0000-0000-4000-8000-000000000001';
select is((select count(*) from pets),1::bigint,'Yalnız kendi hayvanı');
select throws_ok($$insert into pets(name,species,birth_date) values ('Test','Kedi',(now() at time zone 'Europe/Istanbul')::date+1)$$,
 '23514',null,'İleri doğum tarihi engellendi');
select throws_ok($$insert into adoption_applications(listing_id,motivation)
 values ('cccc0000-0000-4000-8000-000000000001','Kendi ilanım')$$,'42501',null,'Kendi ilanına başvuramaz');
insert into adoption_listings(pet_id,title,description,city)
 values ('bbbb0000-0000-4000-8000-000000000001','Test taslak','Yayımlanmadı','Ankara');
insert into lost_found_listings(kind,title,description,city,observed_at)
 values ('found','Test buluntu','Beyaz kedi','Ankara',now());
select throws_ok($$insert into lost_found_listings(kind,title,description,city,observed_at,latitude)
 values ('lost','Test kayıp','Test kedi','Ankara',now(),45)$$,'23514',null,'Eksik koordinat kabul edilmez');
insert into care_tasks(pet_id,title,due_at) values('bbbb0000-0000-4000-8000-000000000001','Tüy bakımı',now());
insert into expenses(pet_id,amount_kurus,category) values('bbbb0000-0000-4000-8000-000000000001',10000,'food');
select throws_ok($$insert into expenses(pet_id,amount_kurus,category)
 values('bbbb0000-0000-4000-8000-000000000001',-1,'food')$$,'23514',null,'Negatif gider reddedilir');
insert into vaccinations(pet_id,vaccine,administered_on,next_due_on)
 values('bbbb0000-0000-4000-8000-000000000001','Test aşı',current_date,current_date+30);
insert into medications(pet_id,name,instructions,starts_on)
 values('bbbb0000-0000-4000-8000-000000000001','Test','Örnek kayıt',current_date);
insert into health_records(pet_id,title,notes,document_path)
 values('bbbb0000-0000-4000-8000-000000000001','Kontrol','Test notu',
 'aaaa0000-0000-4000-8000-000000000001/bbbb0000-0000-4000-8000-000000000001/eeee0000-0000-4000-8000-000000000003.pdf');
insert into storage.objects(bucket_id,name) values
 ('pet-photos','aaaa0000-0000-4000-8000-000000000001/eeee0000-0000-4000-8000-000000000001.jpg'),
 ('post-media','aaaa0000-0000-4000-8000-000000000001/eeee0000-0000-4000-8000-000000000002.jpg'),
 ('health-documents','aaaa0000-0000-4000-8000-000000000001/bbbb0000-0000-4000-8000-000000000001/eeee0000-0000-4000-8000-000000000003.pdf');
select throws_ok($$insert into storage.objects(bucket_id,name) values
 ('health-documents','aaaa0000-0000-4000-8000-000000000001/bbbb0000-0000-4000-8000-000000000002/eeee0000-0000-4000-8000-000000000004.pdf')$$,
 '42501',null,'Başka hayvan için dosya yükleyemez');
insert into appointments(slot_id,pet_id,reason)
 values('dddd0000-0000-4000-8000-000000000002','bbbb0000-0000-4000-8000-000000000001','Kontrol');
select throws_ok($$update appointments set status='confirmed' where pet_id='bbbb0000-0000-4000-8000-000000000001'$$,
 '42501',null,'Sahip randevu onaylayamaz');
insert into messages(conversation_id,body) values('ffff0000-0000-4000-8000-000000000001','Test mesajı');
select is((select count(*) from conversation_members),2::bigint,'Üyeler otomatik oluştu');

set local role anon;
select is((select count(*) from adoption_listings where pet_id='bbbb0000-0000-4000-8000-000000000001'),1::bigint,'Taslak anonim kullanıcıya kapalı');
select is((select count(*) from storage.objects where name like 'aaaa0000-0000-4000-8000-000000000001/%'),1::bigint,'Yalnız açık ilan görseli okunur');
select throws_ok($$select * from health_records$$,'42501',null,'Anonim sağlık verisi okuyamaz');

set local role authenticated;
set local request.jwt.claim.sub='aaaa0000-0000-4000-8000-000000000002';
select throws_ok($$insert into adoption_listings(pet_id,title,description,city)
 values ('bbbb0000-0000-4000-8000-000000000001','Başka ilan','Örnek açıklama','Ankara')$$,
 '42501',null,'Başkasının hayvanını ilan edemez');
insert into adoption_applications(listing_id,motivation)
 values('cccc0000-0000-4000-8000-000000000001','Örnek başvuru');
select throws_ok($$update adoption_applications set status='accepted'$$,'42501',null,'Kendi başvurusunu onaylayamaz');
insert into favorites(adoption_id) values('cccc0000-0000-4000-8000-000000000001');
select throws_ok($$insert into favorites(adoption_id) values('cccc0000-0000-4000-8000-000000000001')$$,'23505',null,'Favori tekil');
select is((select count(*) from appointments),0::bigint,'Başkalarının randevusu gizli');
select is((select count(*) from availability_slots where id='dddd0000-0000-4000-8000-000000000002'),0::bigint,'Dolu saat listelenmez');
select throws_ok($$insert into appointments(slot_id,pet_id,reason)
 values('dddd0000-0000-4000-8000-000000000002','bbbb0000-0000-4000-8000-000000000002','Kontrol')$$,
 '42501',null,'Dolu saate ikinci kayıt yok');
select throws_ok($$insert into care_tasks(pet_id,title,due_at) values('bbbb0000-0000-4000-8000-000000000001','Test',now())$$,
 '42501',null,'Başka hayvana görev ekleyemez');
select is((select count(*) from health_records),0::bigint,'Diğer sahibin sağlık kayıtları gizli');
select is((select count(*) from notifications where kind='message'),1::bigint,'Mesaj bildirimi alıcıya ulaştı');
select throws_ok($$insert into notifications(recipient_id,kind,body) values(auth.uid(),'system','Test')$$,'42501',null,'Bildirim taklidi engellenir');
select throws_ok($$insert into comments(post_id,body) values('eeee0000-0000-4000-8000-000000000001','Test')$$,'42501',null,'Özel gönderiye yorum yapılamaz');
select is((select count(*) from storage.objects where bucket_id='post-media' and name like 'aaaa0000-0000-4000-8000-000000000001/%'),0::bigint,'Özel gönderi medyası görünmez');
insert into follows(following_id) values('aaaa0000-0000-4000-8000-000000000001');
select throws_ok($$insert into follows(following_id) values(auth.uid())$$,'23514',null,'Kendini takip edemez');
insert into reports(adoption_id,reason) values('cccc0000-0000-4000-8000-000000000001','Test ihbarı');
with changed as (update reports set status='resolved' returning id) select is((select count(*) from changed),0::bigint,'İhbar eden işleme alamaz');

set local request.jwt.claim.sub='aaaa0000-0000-4000-8000-000000000003';
select throws_ok($$insert into availability_slots(starts_at,ends_at)
 values(now()+interval '90 minutes',now()+interval '3 hours')$$,'23P01',null,'Veteriner saatleri çakışamaz');
select is((select count(*) from appointments where slot_id='dddd0000-0000-4000-8000-000000000002'),1::bigint,'Hekim randevuyu görebilir');
select throws_ok($$update appointments set status='confirmed',share_health=true$$,'42501',null,'Hekim paylaşım izni veremez');
update appointments set status='confirmed' where slot_id='dddd0000-0000-4000-8000-000000000002';
select is((select count(*) from health_records),0::bigint,'Randevu onayı sağlık izni vermez');
select throws_ok($$insert into messages(conversation_id,body)
 values('ffff0000-0000-4000-8000-000000000001','Katılımcı değilim')$$,'42501',null,'Konuşmaya dışarıdan yazılamaz');
select throws_ok($$insert into conversation_members(conversation_id,user_id)
 values('ffff0000-0000-4000-8000-000000000001',auth.uid())$$,'42501',null,'Sahte üyelik eklenemez');
select throws_ok($$insert into clinics(name,city,address) values ('Test','İzmir','Örnek adres')$$,'42501',null,'Klinik yetkisi sınırlı');

set local request.jwt.claim.sub='aaaa0000-0000-4000-8000-000000000001';
update appointments set share_health=true;
update posts set visibility='members';
select is((select count(*) from favorites),0::bigint,'Diğer kullanıcının favorileri gizli');
select is((select count(*) from reports),0::bigint,'İlan sahibi ihbarı göremez');
select is((select count(*) from adoption_applications),1::bigint,'İlan sahibi başvuruyu görebilir');
update adoption_applications set status='accepted' where listing_id='cccc0000-0000-4000-8000-000000000001';
select is((select status from adoption_listings where id='cccc0000-0000-4000-8000-000000000001'),'adopted','Kabul ilanı kapatır');

set local request.jwt.claim.sub='aaaa0000-0000-4000-8000-000000000003';
select is((select count(*) from health_records),1::bigint,'Süreli sağlık izni çalışır');
select is((select count(*) from vaccinations),1::bigint,'Hekim aşıları okuyabilir');
select is((select count(*) from medications),1::bigint,'Hekim ilaçları okuyabilir');
select is((select count(*) from storage.objects where bucket_id='health-documents'),1::bigint,'Bağlı belgeyi okuyabilir');
select is((select count(*) from expenses),0::bigint,'Hekim giderleri göremez');
select is((select count(*) from care_tasks),0::bigint,'Hekim bakım görevlerini göremez');
select is((select count(*) from storage.objects where bucket_id='post-media' and name like 'aaaa0000-0000-4000-8000-000000000001/%'),1::bigint,'Paylaşılmış gönderi medyası okunur');
insert into comments(post_id,body) values('eeee0000-0000-4000-8000-000000000001','Örnek yorum');
insert into likes(post_id) values('eeee0000-0000-4000-8000-000000000001');
select throws_ok($$insert into likes(post_id) values('eeee0000-0000-4000-8000-000000000001')$$,'23505',null,'Tekrarlı beğeni engellendi');

set local request.jwt.claim.sub='aaaa0000-0000-4000-8000-000000000001';
update appointments set share_health=false;
set local request.jwt.claim.sub='aaaa0000-0000-4000-8000-000000000003';
select is((select count(*) from health_records),0::bigint,'İzin geri alındı');
select is((select count(*) from storage.objects where bucket_id='health-documents'),0::bigint,'Belge erişimi de kalktı');

set local request.jwt.claim.sub='aaaa0000-0000-4000-8000-000000000004';
select is((select count(*) from messages),0::bigint,'Yönetici özel yazışmayı göremez');
select is((select count(*) from health_records),0::bigint,'Yönetici sağlık geçmişini göremez');
with reviewed as (update reports set status='reviewing'
  where adoption_id='cccc0000-0000-4000-8000-000000000001' returning id)
select is((select count(*) from reviewed),1::bigint,'Yönetici ihbarı incelemeye alabilir');
select throws_ok($$insert into veterinarians(profile_id,clinic_id,public_name)
 values('aaaa0000-0000-4000-8000-000000000002','dddd0000-0000-4000-8000-000000000001','Test Hekim')$$,
 '23514',null,'Veteriner rolü olmayan hesap dizine alınmaz');

set local request.jwt.claim.sub='aaaa0000-0000-4000-8000-000000000005';
select lives_ok($$insert into volunteer_listings(title,description,city,kind)
 values ('Test çağrısı','Mama desteği','Ankara','supplies')$$,'Barınak yardım ilanı oluşturabilir');
select is((select count(*) from conversation_members),0::bigint,'Üye listesi üçüncü kişilere kapalı');
set local role anon;
select is((select count(*) from storage.objects where name like 'aaaa0000-0000-4000-8000-000000000001/%'),0::bigint,'İlan kapatıldığında görsel gizlenir');
reset role;
select * from finish();
rollback;
