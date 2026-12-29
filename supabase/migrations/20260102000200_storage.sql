-- avatars ilk migration'da kurulmuştur. Hiçbir kova genel indirmeye açık değildir.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('pet-photos','pet-photos',false,5242880,array['image/jpeg','image/png','image/webp']),
 ('post-media','post-media',false,8388608,array['image/jpeg','image/png','image/webp']),
 ('health-documents','health-documents',false,10485760,array['application/pdf','image/jpeg','image/png']);

create index adoption_photo_idx on public.adoption_listings(photo_path) where photo_path is not null;
create index lost_photo_idx on public.lost_found_listings(photo_path) where photo_path is not null;

-- Aynı adlı nesne üzerine yazmaya izin verilmez. Yeni yükleme için yeni UUID kullanılır.
create policy media_upload on storage.objects for insert to authenticated
  with check (bucket_id in ('pet-photos','post-media')
    and name ~ ('^'||(select auth.uid())||'/[0-9a-f-]{36}\.(jpg|png|webp)$'));
create policy media_self on storage.objects for select to authenticated
  using (bucket_id in ('pet-photos','post-media','health-documents')
    and (storage.foldername(name))[1]=(select auth.uid()::text));
create policy media_delete on storage.objects for delete to authenticated
  using (bucket_id in ('pet-photos','post-media','health-documents')
    and (storage.foldername(name))[1]=(select auth.uid()::text));

-- İlanda/gönderide kaynak satırın görünürlük kuralları da uygulanır.
create policy published_pet_photo on storage.objects for select to anon,authenticated
  using (bucket_id='pet-photos' and (
    exists(select 1 from public.adoption_listings l where l.photo_path=objects.name and l.status='open')
    or exists(select 1 from public.lost_found_listings l where l.photo_path=objects.name and l.status='open')
  ));
create policy shared_post_media on storage.objects for select to authenticated
  using(bucket_id='post-media' and exists(select 1 from public.posts p where p.media_path=objects.name));

-- Belge yolu hem kullanıcı hem hayvan kimliğini içerir. Paylaşım yalnız kayda bağlı dosyayı kapsar.
create policy document_upload on storage.objects for insert to authenticated
  with check(bucket_id='health-documents' and exists(
    select 1 from public.pets p where p.owner_id=(select auth.uid())
      and p.id::text=(storage.foldername(objects.name))[2]
      and objects.name ~ ('^'||p.owner_id||'/'||p.id||'/[0-9a-f-]{36}\.(pdf|png|jpg)$')
  ));
create policy document_consultation on storage.objects for select to authenticated
  using(bucket_id='health-documents' and exists(
    select 1 from public.health_records h where h.document_path=objects.name
      and private.health_access(h.pet_id)
  ));
