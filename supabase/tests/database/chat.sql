-- İki üye ve konuşma dışındaki bir yönetici. Bütün değişiklikler geri alınır.
begin;
set local search_path=public,extensions;
create extension if not exists pgtap with schema extensions;
select no_plan();
insert into auth.users(id,raw_user_meta_data)
select ('ca900000-0000-4000-8000-00000000000'||n)::uuid,jsonb_build_object('display_name','Üye '||n)
from generate_series(1,3)n;
update profiles set role='admin' where id='ca900000-0000-4000-8000-000000000003';
select is((select count(*) from pg_publication_tables where pubname='supabase_realtime'
 and schemaname='public' and tablename in ('conversations','conversation_members','messages','notifications')),4::bigint,'Sohbet yayınları etkin');
select ok((select not public from storage.buckets where id='chat-photos'),'Fotoğraf kovası özel');
set local role anon;
select throws_ok($$select * from chat_rooms()$$,'42501',null,'Anonim kullanıcı gelen kutusunu açamaz');

set local role authenticated;
set local request.jwt.claim.sub='ca900000-0000-4000-8000-000000000001';
select throws_ok($$select open_chat(auth.uid())$$,'42501',null,'Kendine mesaj gönderemez');
select set_config('test.room',open_chat('ca900000-0000-4000-8000-000000000002')::text,true);
select set_config('test.topic',(select 'dm:'||id||':'||channel_key from chat_rooms()),true);
select ok(private.chat_channel(current_setting('test.topic')),'Üye kanala katılabilir');
select ok(not private.chat_channel(current_setting('test.topic')||'x'),'Tam kanal adı gerekir');
select is((select count(*) from conversation_members),2::bigint,'Tam iki üye');
insert into messages(conversation_id,body,client_id)
 values(current_setting('test.room')::uuid,'İlk mesaj','ca900000-0000-4000-8000-000000000011');
select set_config('test.first',(select id::text from messages where position_no=1),true);
select throws_ok($$insert into messages(conversation_id,body,client_id)
 values(current_setting('test.room')::uuid,'Tekrar','ca900000-0000-4000-8000-000000000011')$$,'23505',null,'Aynı gönderim iki kez kaydedilemez');
select throws_ok($$insert into messages(conversation_id,body) values(current_setting('test.room')::uuid,'  ')$$,'23514',null,'Boş içerik yasak');
select throws_ok($$update conversation_members set read_through=99$$,'42501',null,'Okuma konumu elle değiştirilemez');
select ok(not mark_chat_read(current_setting('test.room')::uuid,current_setting('test.first')::uuid),'Kendi mesajı okuma kanıtı değildir');
select set_config('test.photo',auth.uid()||'/'||current_setting('test.room')||'/'||gen_random_uuid()||'.webp',true);
select throws_ok($$insert into messages(conversation_id,body,photo_path) values(current_setting('test.room')::uuid,'',current_setting('test.photo'))$$,'42501',null,'Var olmayan fotoğraf bağlanamaz');
insert into storage.objects(bucket_id,name) values('chat-photos',current_setting('test.photo'));
set local request.jwt.claim.sub='ca900000-0000-4000-8000-000000000002';
select is(open_chat('ca900000-0000-4000-8000-000000000001'),current_setting('test.room')::uuid,'Karşı yönde aynı görüşme');
select is((select count(*) from storage.objects where name=current_setting('test.photo')),0::bigint,'Gönderilmemiş fotoğraf gizli');
set local request.jwt.claim.sub='ca900000-0000-4000-8000-000000000001';
insert into messages(conversation_id,body,photo_path) values(current_setting('test.room')::uuid,'',current_setting('test.photo'));
select is(chat_unread(),0::bigint,'Gönderenin sayacı artmaz');
select is((select count(*) from chat_rooms('ilk mesaj')),1::bigint,'Önceki metinle arama');
set local request.jwt.claim.sub='ca900000-0000-4000-8000-000000000002';
select is((select count(*) from storage.objects where name=current_setting('test.photo')),1::bigint,'Alıcı gönderilen fotoğrafı okur');
select is(chat_unread(),2::bigint,'İki okunmamış mesaj');
select is((select preview from chat_rooms()),'Fotoğraf','Fotoğraf önizlemesi');
select ok(mark_chat_read(current_setting('test.room')::uuid,current_setting('test.first')::uuid),'İlk mesaj okundu');
select is(chat_unread(),1::bigint,'Yeni mesaj okunmadı');
select is((select count(*) from notifications where chat_id=current_setting('test.room')::uuid and read_at is null),1::bigint,'Yalnız okunan bildirimi kapat');
select ok(mark_chat_read(current_setting('test.room')::uuid,(select id from messages where position_no=2)),'Fotoğraf okundu');
select ok(mark_chat_read(current_setting('test.room')::uuid,current_setting('test.first')::uuid),'Geç gelen okuma isteği güvenli');
select is(chat_unread(),0::bigint,'Okuma konumu geri gidemez');

set local request.jwt.claim.sub='ca900000-0000-4000-8000-000000000003';
select is((select count(*) from messages),0::bigint,'Yönetici özel mesajları göremez');
select is((select count(*) from chat_rooms(room=>current_setting('test.room')::uuid)),0::bigint,'UUID ile sohbet sızmaz');
select is((select count(*) from storage.objects where name=current_setting('test.photo')),0::bigint,'Dosya adresi okuma yetkisi vermez');
select ok(not private.chat_channel(current_setting('test.topic')),'Üçüncü hesap kanala giremez');
select ok(not mark_chat_read(current_setting('test.room')::uuid,current_setting('test.first')::uuid),'Üçüncü hesap okundu gönderemez');
select throws_ok($$insert into messages(conversation_id,body) values(current_setting('test.room')::uuid,'Gizli')$$,'42501',null,'Üçüncü hesap yazamaz');

set local request.jwt.claim.sub='ca900000-0000-4000-8000-000000000001';
select is((select peer_seen from chat_rooms()),2::bigint,'Gönderen okundu bilgisini görür');
insert into messages(conversation_id,body) values(current_setting('test.room')::uuid,'Okunmadı');
insert into social_blocks(target_id) values('ca900000-0000-4000-8000-000000000002');
select ok((select locked and blocked_by_me from chat_rooms()),'Engelleme durumu');
set local request.jwt.claim.sub='ca900000-0000-4000-8000-000000000002';
select is(chat_unread(),0::bigint,'Kilitli sohbet sayacı açık tutmaz');
select ok(not private.chat_channel((select 'dm:'||id||':'||channel_key from chat_rooms())),'Engelliyken yeni kanal da kapalı');
select throws_ok($$insert into messages(conversation_id,body) values(current_setting('test.room')::uuid,'Engelli')$$,'42501',null,'Engellenen yazamaz');
set local request.jwt.claim.sub='ca900000-0000-4000-8000-000000000001';
delete from social_blocks where target_id='ca900000-0000-4000-8000-000000000002';
select ok(not private.chat_channel(current_setting('test.topic')),'Engel kalkınca eski kanal geçersiz kalır');
select ok(private.chat_channel((select 'dm:'||id||':'||channel_key from chat_rooms())),'Yeni kanala yeniden katılabilir');
set local request.jwt.claim.sub='ca900000-0000-4000-8000-000000000002';
select is(chat_unread(),1::bigint,'Engel kalkınca okunmamış mesaj korunur');
select * from finish();
rollback;
