begin;
set local search_path=public,extensions;
create extension if not exists pgtap with schema extensions;
select no_plan();
insert into auth.users(id,raw_user_meta_data)
select ('ad000000-0000-4000-8000-00000000000'||n)::uuid,
       jsonb_build_object('display_name','TEST '||n)
from generate_series(1,4) n;

set local role authenticated;
set local request.jwt.claim.sub='ad000000-0000-4000-8000-000000000001';
select set_config('test.listing',publish_adoption(
 jsonb_build_object('name','Pati','title','SQLTestPati','description','Çok oyuncu','city','İzmir',
 'species','Kedi','breed','Tekir','birth_month',date_trunc('month',current_date-interval '8 months')::date,
 'sex','female','vaccination','full','neutered','yes','energy','low','home_need','any','with_kids','yes','with_pets','no'),
 array[auth.uid()||'/00000000-0000-4000-8000-000000000001.webp',auth.uid()||'/00000000-0000-4000-8000-000000000002.webp'])::text,true);
select is((select count(*) from pets),1::bigint,'Hayvan kartı oluştu');
select is((select cardinality(gallery) from adoption_listings where id=current_setting('test.listing')::uuid),1,'Galeri oluşturuldu');
select throws_ok($$update adoption_listings set gallery=array['ad000000-0000-4000-8000-000000000003/00000000-0000-4000-8000-000000000003.jpg'] where id=current_setting('test.listing')::uuid$$,'23514',null,'Başkasının fotoğrafı galeriye eklenemez');
select throws_ok($$insert into adoption_applications(listing_id,motivation) values(current_setting('test.listing')::uuid,'Benim ilanım')$$,'42501',null,'Kendi ilanına başvuramaz');
set local role anon;
select is((select count(*) from find_adoptions('{"ara":"sqltestpati","species":"Kedi","breed":"tekir","age":"baby","sex":"female","sehir":"izmir","vaccination":"full","neutered":"yes"}')),1::bigint,'Filtreler birlikte uygulanır');
select is((select count(*) from find_adoptions('{"ara":"sqltestpati","age":"adult"}')),0::bigint,'Yanlış yaş grubu elenir');
select is((select score from find_adoptions('{"ara":"sqltestpati","match":"1","pace":"low","home":"flat","kids":"1","prefer":"Kedi"}')),100,'Tüm ölçütler uyumlu');
select is((select score from find_adoptions('{"ara":"sqltestpati","match":"1","pace":"high","home":"flat","prefer":"Köpek"}')),31,'Uyuşmayan tercih ve tempo puan kazandırmaz');
select is((select count(*) from find_adoptions('{"ara":"sqltestpati","match":"1","home":"flat","pets":"1"}')),0::bigint,'Hayvanla uyumsuz ilan elenir');
select throws_ok($$select adoption_message(current_setting('test.listing')::uuid,'Test mesajı')$$,'42501',null,'Anonim mesaj engellendi');
set local role authenticated;
set local request.jwt.claim.sub='ad000000-0000-4000-8000-000000000002';
with changed as (update adoption_listings set title='Yetkisiz' where id=current_setting('test.listing')::uuid returning id)
 select is(count(*),0::bigint,'Başkasının ilanını değiştiremez') from changed;
with removed as (delete from adoption_listings where id=current_setting('test.listing')::uuid returning id)
 select is(count(*),0::bigint,'Başkasının ilanını silemez') from removed;
insert into adoption_applications(listing_id,motivation) values(current_setting('test.listing')::uuid,'Uygun bir yuvam var');
select set_config('test.app',(select id::text from adoption_applications limit 1),true);
select throws_ok($$insert into adoption_applications(listing_id,motivation) values(current_setting('test.listing')::uuid,'Tekrar başvuru')$$,'23505',null,'Mükerrer başvuru engellenir');
select is(decide_adoption(current_setting('test.listing')::uuid,current_setting('test.app')::uuid,'accepted'),false,'Kendi başvurusunu onaylayamaz');
select set_config('test.room',adoption_message(current_setting('test.listing')::uuid,'Evde çocukla yaşayabilir mi?')::text,true);
select is(adoption_message(current_setting('test.listing')::uuid,'Merhaba')::text,current_setting('test.room'),'Tek görüşme kullanılır');
set local request.jwt.claim.sub='ad000000-0000-4000-8000-000000000003';
insert into adoption_applications(listing_id,motivation) values(current_setting('test.listing')::uuid,'İkinci aday');
select is((select count(*) from conversation_feed()),0::bigint,'Üçüncü kişi mesajlara erişemez');
select is((select count(*) from adoption_applications),1::bigint,'Başvurular birbirinden gizli');
set local request.jwt.claim.sub='ad000000-0000-4000-8000-000000000004';
insert into adoption_applications(listing_id,motivation) values(current_setting('test.listing')::uuid,'Üçüncü aday');
select set_config('test.other',(select id::text from adoption_applications limit 1),true);
set local request.jwt.claim.sub='ad000000-0000-4000-8000-000000000001';
select is((select count(*) from notifications where kind='application'),3::bigint,'Başvurular bildirilir');
select is((select count(*) from notifications where topic='application' and application_id=current_setting('test.app')::uuid),1::bigint,'Bildirim hedefi application başvurusuna bağlı');
select is(decide_adoption(current_setting('test.listing')::uuid,current_setting('test.other')::uuid,'rejected'),true,'İlan sahibi reddedebilir');
select is(decide_adoption(current_setting('test.listing')::uuid,current_setting('test.app')::uuid,'accepted'),true,'İlan sahibi kabul edebilir');
select is((select count(*) from adoption_applications where status='rejected'),2::bigint,'Diğer bekleyen başvurular reddedilir');
select is(adoption_message(current_setting('test.listing')::uuid,'Görüşelim',current_setting('test.app')::uuid)::text,current_setting('test.room'),'İlan sahibi kabul sonrası aynı odadan yanıtlar');
select is(decide_adoption(current_setting('test.listing')::uuid,current_setting('test.other')::uuid,'accepted'),false,'İkinci kabul engellenir');
set local request.jwt.claim.sub='ad000000-0000-4000-8000-000000000002';
select is((select count(*) from notifications where kind='application'),1::bigint,'Karar bildirimi başvurana gider');
select is((select count(*) from notifications where topic='result' and application_id=current_setting('test.app')::uuid),1::bigint,'Bildirim hedefi result başvurusuna bağlı');
select is((select listing_title from adoption_applications limit 1),'SQLTestPati','Sonuç ekranı için başlık korunur');
select is((select count(*) from find_adoptions('{"ara":"sqltestpati"}')),0::bigint,'Sahiplendirilen hayvan önerilmez');
reset role;
select * from finish();
rollback;
