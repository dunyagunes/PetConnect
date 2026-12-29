# PetConnect teknik denetim raporu

## Kapsam

Bu denetim çalışma alanındaki PetConnect sürümünü kapsar. Next.js 16.5.2 üretim sunucusu, Node.js 24.22.3, Chromium, Playwright Core, yerel PostgreSQL, Supabase Auth, PostgREST, Storage, Realtime ve Mailpit kullanıldı. Sunucu ve tarayıcı aynı yerel Supabase örneğine bağlandı. Uzak proje veya Vercel üzerinde değişiklik yapılmadı.

**Sonuç** — 52 uygulama testi ve 405 pgTAP kontrolü geçti. İki kod düzeltmesi yapıldı. Sonuçlar belirtilen senaryolarla sınırlıdır. Bu rapor canlı ortam için güvenlik garantisi vermez. Git deposunda denetim sırasında referans alınabilecek bir commit yoktu.

## Bulgular ve düzeltmeler

### Profil fotoğrafında dosya içeriği doğrulanmıyordu

**Düzeltildi.** Yerel bir kullanıcı, JPEG türü belirtilmiş düz metin dosyasını profil formundan yükleyebildi. Uygulama “Fotoğraf güncellendi.” yanıtını verdi. Dosya kaldırıldı. Önceki kontrol dosyanın bildirilen türü ve boyutuyla sınırlıydı.

- `src/features/account/actions.ts` artık Sharp ile içeriği çözüp doğrulamadan Storage'a yazmıyor. En uzun kenar 640 piksel ile sınırlı. Çıktı WebP olarak yeniden kodlanıyor. Giriş ve çıktı için 800 KiB sınırı uygulanıyor.
- `src/lib/pet-photo.ts` bildirilen türü gerçek biçimle karşılaştırıyor. Çok sayfalı görüntü sınırı, 32 milyon piksel sınırı ve yeniden kodlama korunuyor. Diğer modüllerin varsayılan uzun kenarı 1600 piksel.
- `tests/media.test.mts` boş, büyük, izin verilmeyen, hatalı etiketlenmiş ve geçerli görüntüleri kapsıyor. Geçerli örnekte çıktı boyutu, WebP biçimi ve EXIF'in kaldırılması doğrulandı.
- Aynı hatalı JPEG örneği düzeltme sonrasında Playwright ile tekrar gönderildi. Form Türkçe hata verdi. Kullanıcının `avatar_path` alanı boş kaldı ve kovada o kullanıcı için sıfır nesne bulundu.

Bu düzeltme uygulama üzerinden yapılan yüklemeleri kapsıyor. Storage politikaları doğrudan API çağrılarında dosya yolunu, erişimi, bildirilen türü ve boyut sınırını denetler. Sharp dönüşümünün her doğrudan Storage yazımında çalıştığı varsayılmamalı.

### Veteriner panelinde aynı kaydın iki kez okunması

**Düzeltildi.** Randevu denemesi tamamlanıp geçici kayıtlar temizlenirken sunucuda “Çalışma planı okunamadı” hatası görüldü. İlk dizin sorgusu ile ikinci zorunlu hekim sorgusu arasında kaydın yok olması bu hatayı üretebiliyordu. Günlük zamanları bu olasılıkla uyumlu. İlk hatanın tam zamanlaması ayrıca yeniden üretilemedi.

`src/features/vets/panel.tsx` ve `src/features/vets/settings.tsx` aynı yetkili hekim okumasını paylaşıyor. Rol kontrolü, oturum kimliği filtresi ve etkin hekim ile klinik şartını uygulayan RLS korunuyor. Artık eşleşme yoksa ayar formu oluşturulmuyor. Gerçek sorgu hataları yine hata ekranına gidiyor. Üretim derlemesi yenilendikten sonra klinik eşleştirme, randevu yaşam döngüsü ve değerlendirme yeniden geçti. Hekim pasife alınınca klinik eşleşmesi ekranı açıldı ve ayar formu gösterilmedi. İkinci çalıştırmada aynı sunucu hatası kayda geçmedi.

### Otomasyon sırasında karşılaşılan sorunlar

- Klinik kayıt formundaki onay penceresi ilk denemede kapandı. Ayrıca test kullanıcısının rolü hazırlanırken panelin canlı yönlendirmesi bir sayfa geçişiyle çakıştı. Testte rol hazırlığını panelden ayrıldıktan sonra yaptık ve onay metnini doğruladık.
- Bildirim silme kontrolünde 450 ms sonrasına ait ekran sayısı eski kaldı. Tekrar denemede önce veritabanında dört kayıt kaldığı, ardından beşinci görünür satırın ekrandan kalktığı doğrulandı.
- Next.js geçişi sırasında gizli ve görünür iki içerik alanı bulunduğunda sağlık testinin ilk seçicisi belirsiz kaldı. Test yalnızca görünür bölümü bekleyecek şekilde tekrarlandı.
- Metinsiz video, soru formunda “Sorunu yaz.” hatasıyla reddedildi. Soru ve normal gönderi akışları ayrı değerlendirildi.

## Test sonuçları

| Kontrol | Sonuç ve kanıt |
|---|---|
| ESLint, TypeScript ve Node testleri | `npm run check` geçti. 52 test başarılı, hata ve atlama yok. |
| Veritabanı | 13 SQL dosyasında 405 pgTAP kontrolü geçti. Dosyalar yerel PostgreSQL üzerinde doğrudan çalıştırıldı. |
| Supabase bağlantısı | `npm run db:check` geçti. Veteriner dizini, topluluk akışı, 5 açık tablo ve 28 özel tablonun anonim erişim engeli denetlendi. |
| Üretim derlemesi | `npm run build` geçti. Playwright testleri `next start` üzerinde yapıldı. |
| Bağımlılıklar | `npm audit --omit=dev` tarama anında 0 bilinen açık bildirdi. Geliştirme bağımlılıkları bu sonuca dahil değil. |
| Kayıt ve oturum | E-posta koduyla kayıt, korumalı sayfa, profil adı değişikliği, çıkış, yeniden giriş, parola sıfırlama, eski parolayı reddetme ve yeni parolayla giriş geçti. Kodlar yerel Mailpit'ten okundu. |
| Rol ve yönetim | Normal kullanıcının yönetici ekranına girememesi, 8 istatistik kartı, kullanıcı arama, filtreleme, sıralama, onaydan vazgeçme, askıya alma, askıyı kaldırma, ilan gizleme ve geri açma, şikâyet kararı, veteriner onayı ve 7 işlem kaydı doğrulandı. Askı mevcut oturum ve yeniden girişle kontrol edildi. |
| Sahiplendirme | İki resimle oluşturma, galeri, başlık ve görsel değiştirme, eski nesnenin kaldırılması, yabancı hesaba düzenleme engeli, favori, üç başvuru, mesaj, ret, kabul, diğer bekleyenin otomatik reddi, kapalı ilan görünürlüğü, silme ve dosya temizliği geçti. |
| Kayıp ve bulunan | Telefon içeren açıklamanın reddi, harita işaretleme, ilan yayınlama, bulunan olarak güncelleme, fotoğraf değiştirme, özel gözlem, bildirim bağlantısı, yanıt ve sohbet, kavuşma sonrası konumun kaldırılması ve silme geçti. Üçüncü hesap ve misafir özel gözlem metnini görmedi. |
| Mesajlaşma | Ayrı tarayıcı bağlamlarında iki üye ve bir dış hesap kullanıldı. Canlı mesaj, sayaç, okundu, çevrim içi, yazıyor, fotoğraf ve geçmiş geçti. Dış hesaba konuşma ve fotoğraf isteklerinde 404 döndü. Bağlantı kesintisinde taslak korundu. Yeniden bağlantı, engelleme, engel kaldırma, arama, bildirim ve 51 mesajlık sayfalama geçti. |
| Bildirimler | Canlı takip ve yorum bildirimi, beğeni tercihi, okuma, toplu okuma, silme, filtre, ikinci sayfa, çevrim dışından dönüş, aşı, bakım ve başvuru bağlantıları geçti. Hatırlatma fonksiyonu testte doğrudan çalıştırıldı. |
| Topluluk | Fotoğraflı soru, beğeni, yanıt, kaydetme, takip ve bırakma, düzenleme, şikâyeti yöneticide görme, engelleme ve silme geçti. İçerik kaldırma kararı ayrıca yönetici akışında sınandı. |
| Profil ve dosya | Boyut aşımı reddedildi. Geçerli JPG yüklendi, sayfa yenilendikten sonra profil fotoğrafı açıldı. Kaldırma işleminden sonra eski URL 404 döndürdü. |
| Video | Normal gönderide metinsiz WebM yüklendi, oynatıldı ve silindi. 10 baytlık aralık isteği 206 döndürdü. MP4 oynatma denenmedi. |
| Klinik ve randevu | Klinik oluşturma, hekim eşleştirme, çalışma saatleri, iki müsait saat yayımlama, canlı müsaitlik, talep, onay, kullanıcı iptali, ret, tamamlama, hasta listesi ve değerlendirme geçti. Tamamlanabilir ziyaret için başlangıç kaydı SQL ile hazırlandı. |
| Bakım ve gönüllülük | Görev oluşturma, davet ve aile onayı, paylaşılan görevi tamamlama, izni geri alma, gider ekleme, düzenleme, silme ve grafik gösterimi geçti. Barınak ilanı, filtre, başvuru, kabul, kapatma ve geri çekme geçti. |
| Hayvan kimliği ve sağlık | QR indirildi ve çözüldü. Açık kimlikte mikroçip ve iç kimlik görülmedi. İkinci profil, kilo grafiği, ilaç düzenleme, aşı ve bakım özeti geçti. Yabancı kullanıcı belgeye 404 aldı. İzinli veteriner sağlık belgesine 200, özel albüme 404 aldı. Veterinerin eklediği aşı sahibinde göründü. Yetki geri alındıktan sonra veterinerin belge isteği 404 döndürdü. QR yenilendiğinde eski bağlantı, paylaşım kapatıldığında yeni bağlantı geçersiz oldu. Mobil koyu tema, profil düzenleme ve silme kontrolleri geçti. |
| Genel arayüz | Son üretim derlemesinde `npm run test:ui` geçti. 11 genel sayfada 320, 390, 820 ve 1440 piksel genişliklerde yatay taşma kontrol edildi. Mobil koyu ve masaüstü açık temada axe taramaları yapıldı. İçeriğe atlama bağlantısı ve menüde Tab ile Escape tuşları doğrulandı. |

## Veri güvenliği

- `public` şemasındaki 41 tablonun tamamında RLS etkin ve her tabloda en az bir politika var. İnceleme sırasında `public` ve `storage.objects` üzerinde toplam 147 politika görüldü. 21'i Storage nesnelerine ait. Uygulama rollerinde tablo boşaltma yetkisi bulunmadı.
- Yerel veritabanındaki `public` ve `private` şemalarında 92 adet `SECURITY DEFINER` fonksiyonunun tamamında boş `search_path` ayarı vardı. Uygulama rollerinin hatırlatma işini başlatamadığı test edildi.
- Kayıt formundan yönetici rolü isteme, metadata üzerinden rol bildirme ve rol sütununu doğrudan değiştirme testleri yetki yükseltmedi. Doğrulanmamış mesleki başvuru ve yetkisiz yönetici işlemleri engellendi. Yönetici kendi hesabını askıya alamadı ve işlem geçmişini değiştiremedi.
- SQL testlerinde üçüncü hesapların ve yöneticilerin özel sağlık verileri, üyesi olmadıkları sohbetler ve başkalarının bildirimleri üzerindeki sınırları doğrulandı. Veteriner sağlık izni, iznin geri alınması, süresinin dolması ve albüm gizliliği ayrı kontrol edildi.
- İki bağımsız PostgreSQL bağlantısında farklı hayvan sahipleri aynı saate eşzamanlı talep verdi. Biri kaydedildi, diğeri `42501` ile reddedildi. Etkin randevu sayısı 1 kaldı. Satır kilidi yanında `one_booking_per_slot` benzersiz indeksi doğrulandı.
- Beş Storage kovası da özel. `avatars`, `pet-photos`, `health-documents`, `post-media` ve `chat-photos` için dosya boyutu ve MIME kısıtları var. Özel belge ve sohbet erişimi oturum sahibinin yetkisiyle sınırlandırılıyor.
- 11 Server Action dosyasının oturum ve doğrulama giriş noktaları tarandı. Özellikle yönetim, klinik, randevu, ilan, fotoğraf, evcil hayvan, bakım, topluluk, mesaj ve bildirimlerde `requireAccount`, `petAccess`, `approved`, sahiplik sorguları ve yetkili RPC kullanımı incelendi. Proxy kontrolü tek başına yetki kanıtı kabul edilmedi. Her eylemin tüm parametre kombinasyonları tek tek çağrılmadı.
- Git'e eklenebilir 235 kaynak dosyası ve tarayıcı için derlenmiş 40 JavaScript dosyası seçilmiş gizli anahtar imzaları için tarandı. Özel anahtar, servis anahtarı, JWT, parolalı PostgreSQL URL'si veya gizli değer içeren genel ortam değişkeni eşleşmesi bulunmadı. `.env.local` Git kapsamı dışında. Ortam dosyalarından yalnızca `.env.example` eklenebilir. Geçmiş commit ve uzak depo taraması yapılmadı.

### SQL testlerinin dağılımı

| Dosya | Geçen test | Dosya | Geçen test |
|---|---:|---|---:|
| accounts | 7 | platform | 55 |
| roles | 20 | adoption | 28 |
| lost | 25 | pets | 37 |
| veterinary | 32 | community | 41 |
| chat | 39 | care | 36 |
| admin | 51 | notifications | 29 |
| audit | 5 | **Toplam** | **405** |

Yeni `supabase/tests/database/audit.sql` dosyası RLS, TRUNCATE ayrıcalıkları, arama yolu, Storage sınırları ve hatırlatıcı çalıştırma yetkisini denetler. Testler işlem sonunda geri alınır.

## Test verilerinin temizliği

Geçici kullanıcı, klinik ve dosya kimlikleriyle eşleşen kayıt kalmadı. İki veteriner denemesindeki geçici hesaplara ait dört klinik ve hekim oluşturma kaydı da temizlendi. Başlangıçta ve son kontrolde `pet-photos` kovasında 16, `post-media` kovasında 6 nesne vardı. Yerel Auth kullanıcı sayısı süreç boyunca 22'den 24'e çıktı. Test kimlikleriyle eşleşmeyen iki yeni hesaba dokunulmadı.

## Yeniden çalıştırma

1. İzole bir yerel Supabase projesine migration'ları uygulayın. Uygulamayı yerel proje URL'si ve yayımlanabilir anahtarla yapılandırın. E-posta doğrulaması ve kod içeren yerel e-posta şablonları etkin olmalı.
2. `npm ci`, `npm run check`, `npm run db:check` ve `npm run build` çalıştırın. Supabase CLI ile hazırlanmış yerel ortamda SQL dosyalarını `npm run db:test` ile çalıştırabilirsiniz. Bu denetimde CLI yerine aynı dosyalar mevcut yerel PostgreSQL üzerinde çalıştırıldı.
3. `npm start` ile üretim sunucusunu açın. İkinci terminalde yerel PostgreSQL test parolasını `TEST_PG_PASSWORD` ortam değişkeninde sağlayın. Gerekirse `BASE_URL`, `TEST_MAIL_URL`, `TEST_PG_PORT` ve `CHROME_PATH` ayarlayın. Parolayı Git'e veya `NEXT_PUBLIC_` alanlarına koymayın.
4. `npm run test:access` iki bağlantılı randevu yarışını ve kayıt, doğrulama, yetkisiz yönetim erişimi, sahte JPEG reddi, çıkış ve giriş senaryolarını çalıştırır. Yalnızca yerel test veritabanında kullanın. Geçici hesap ve klinik oluşturup temizler.
5. `npm run test:ui` genel sayfa ve erişilebilirlik kontrolleri içindir. Yukarıdaki çok kullanıcılı kapsamlı tarayıcı denemeleri bu denetimde ayrıca çalıştırılan yerel Playwright betiklerini içerir. İki npm komutu tek başına bütün senaryoları tekrarlamaz.

## Sınırlar

- Onay ve ret yetkileri hem rol hem yönetim SQL testlerinde incelendi. Tarayıcıda veteriner onayı doğrulandı. Barınak rolü gönüllülük testi için veritabanında hazırlandı. Barınak doğrulama ve reddedilen adayın yeniden başvuru süreci tarayıcıda baştan sona tekrarlanmadı.
- Bazı çok kullanıcılı denemeler ilk düzeltmeden sonra, veteriner panelindeki ikinci düzenlemeden önce yapıldı. Son değişiklikle doğrudan ilgili veteriner akışı tekrarlandı. Bütün modüller her derleme sonrasında yeniden sınanmadı.
- Testlerin bir kısmında rol, klinik, hayvan veya başlangıç kayıtları SQL ile hazırlandı. Böyle bir hazırlık ilgili kaydın kullanıcı arayüzünden oluşturulduğunu kanıtlamaz.
- Yerel kurulumda gerçek e-posta teslimatı, yönetilen Supabase Cron, canlı proje izinleri, Vercel ağ ve gizli değişken ayarları sınanmadı.
- PDF ve video kontrolleri imza ve tür kontrolleriyle sınırlı. Kötü amaçlı içerik taraması, tüm kodekler, büyük ölçekli eşzamanlı kullanım ve bağımsız sızma testi yapılmadı.
- Bu tur Chromium ile sınırlı. Safari, Firefox, fiziksel cihaz ve gerçek ekran okuyucu testleri yapılmadı.

## Yayın hazırlığı sırasında yapılan ek kontroller

- Temiz kaynak kopyasında Node.js 24 ile `npm ci`, ESLint, TypeScript ve 54 test geçti. Önceki 52 teste Git ve Vercel ayarları için iki denetim eklendi. Üretim bağımlılıkları için `npm audit --omit=dev` bilinen açık bildirmedi. Kurulumda ESLint 9 için destek süresi uyarısı alındı.
- Ortam değişkenleri olmadan CI derlemesi, yerel Supabase ayarlarıyla üretim derlemesi ve temsili HTTPS adresi ile yayımlanabilir anahtar kullanılarak yerelde `npm run build:vercel` tamamlandı. Gerçek Vercel ortamı ve uzak Supabase bağlantısı bu testlere dahil değildi.
- Ayrı, boş PostgreSQL 19 veritabanında Auth, Storage ve Realtime sistem tablolarının gerekli alanları modellenerek 20 migration sırayla uygulandı. 41 uygulama tablosunda RLS etkin bulundu ve 405 pgTAP kontrolü geçti. Geçici veritabanı kaldırıldı. Yerel sunucuda pg_cron bulunmadığından uzak Cron işi sınanmadı.
- Git testleri yalnızca boş ortam şablonunun izlenmesini, zorla eklenen yerel ayar ve veri dosyalarının reddedilmesini ve geçmişte kalmış yapay anahtarın gönderim öncesinde yakalanmasını kapsar. GitHub Actions ve Vercel sonuçları ilgili hizmetlerde ayrıca kontrol edilmelidir.
