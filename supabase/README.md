# PetConnect ve Supabase

Uygulama ile yönetim araçları ayrı kimlik bilgileri kullanır. Next.js yalnızca Supabase proje adresini ve yayımlanabilir anahtarı alır. Migration uygulamak için Supabase CLI kendi oturumunu kullanır.

## Uzak projeyi bağlama

1. [Supabase Dashboard](https://supabase.com/dashboard) üzerinden PetConnect için bir geliştirme projesi seçin veya oluşturun. Veritabanı parolasını parola yöneticisinde saklayın. Üretim ve geliştirme için ayrı projeler kullanın.
2. Proje ayarlarından **Project Reference** değerini alın. **Connect** bölümünde Project URL, **Settings → API Keys** bölümünde Publishable key bulunur. Project Reference, URL’deki proje kimliğidir.
3. Node.js 24 ve npm ile `petconnect` klasöründe aşağıdaki komutları çalıştırın. Bu depo Supabase CLI 3 kullanır. Oturum açma ve veritabanı parolası sorularını yalnızca CLI içinde yanıtlayın.

```sh
npm ci
npx supabase login
npx supabase link --project-ref PROJE_REFERANSI
npx supabase migration list --remote
npx supabase db push --remote --dry-run
```

4. Proje kimliğini ve bekleyen dosyaları inceleyin. Boş projede yirmi migration, yönetici paneli uygulanmış projede iki yeni migration görünür. Mevcut verisi olan projede yedeği, oturum ve Storage politikalarını, tablo adlarını ve migration geçmişini karşılaştırın. Çakışma varsa önce giderin. Uzak veritabanında reset çalıştırmayın.

```sh
npx supabase db push --remote
npx supabase migration list --remote
```

5. Proje kökünde `.env.local` yoksa `.env.example` dosyasını bu adla kopyalayın. Üretim değerlerini geliştirme dosyasına yazmayın. [Üretim ayarları](../docs/YAYINLAMA.md) için Vercel ortamlarını kullanın. Sunucuyu yeniden başlatın.

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://PROJE_REFERANSI.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_BURAYA_PROJENIN_YAYIMLANABILIR_ANAHTARI
```

6. **Authentication → URL Configuration** içinde Site URL alanını geliştirmede `http://localhost:3000`, üretimde uygulamanın HTTPS adresi olarak ayarlayın. E-posta sağlayıcısını açın. E-posta doğrulamasını etkinleştirin. [Kimlik doğrulama kılavuzundaki](../docs/KIMLIK.md) iki Türkçe kod şablonunu ve SMTP ayarlarını uygulayın.
7. Aşağıdaki kontrolleri çalıştırın. İlk komut yayımlanabilir anahtarla Data API üzerinden salt okunur kontrol yapar. Beklenen sonuç veteriner dizinine, topluluk akışına ve beş açık tabloya erişim, yirmi sekiz özel tabloya anonim erişim engelidir. Siteyi açıp kayıt ve giriş akışını kontrol edin.

```sh
npm run db:check
npm run dev
```

8. **Storage** altında beş kovanın da özel, **Database → Publications** altında `supabase_realtime` yayınının `profiles`, `conversations`, `conversation_members`, `messages`, `notifications`, `appointments`, `vet_calendar_versions`, `social_versions` ve `notification_preferences` tablolarını içerdiğini doğrulayın. Vercel kullanıyorsanız iki ortam değişkenini ilgili ortama girin ve yeniden derleyin. Önizleme ile üretim kimlik bilgilerini ayırın.

`private` şemasını API üzerinden erişime açmayın. `service_role`, `sb_secret_` anahtarı, veritabanı parolası ve kişisel erişim belirteci uygulamada kullanılmaz. Bunları Git’e, istemci koduna veya sohbete eklemeyin. `.env.local` ve CLI geçici dosyaları Git dışında kalır. `git check-ignore .env.local` dosyanın yok sayıldığını gösterir.

## Yerel ve izole test

Docker çalışırken `npx supabase start` ve `npx supabase status` ile yerel projeyi başlatın. Daha önce başlatılmış projelerde yeni migration’lar için `npx supabase db push` kullanın. Yerel API URL ve Publishable key değerlerini geliştirme ortamına alın. İki farklı test hesabıyla dosya ve mesaj erişimini deneyin.

```sh
npm run db:test
npm run db:check
npm run check
npm run build
```

`db:test` yalnız yerel CLI ortamını hedefler. `tests/database/accounts.sql`, `tests/database/platform.sql`, `tests/database/roles.sql`, `tests/database/adoption.sql`, `tests/database/lost.sql`, `tests/database/pets.sql`, `tests/database/veterinary.sql`, `tests/database/community.sql`, `tests/database/chat.sql`, `tests/database/care.sql`, `tests/database/admin.sql`, `tests/database/notifications.sql` ve `tests/database/audit.sql` pgTAP testleridir. Örnek sahip, veteriner, yönetici ve barınak hesapları, hayvanlar, ilanlar, başvurular, sağlık kayıtları, mesajlar ve dosya meta verileri aynı test işlemi içinde oluşturulup `ROLLBACK` ile geri alınır. Testlerde gerçek dosya yüklenmez. Örnek veri seed işlemi kapalıdır. Sekiz yayımlanmış rehber yazısı uygulama içeriğidir.

## Migration sırası

| Dosya | İçerik |
| --- | --- |
| `20260101000000_accounts.sql` | Auth tetikleyicisi, profiles, rol tipi, avatars ve profil yayını |
| `20260101000100_guides.sql` | Herkese açık Pati Rehberi |
| `20260102000000_platform.sql` | 24 ek tablo, profiles oluşturma tarihi, indeksler ve kısıtlar |
| `20260102000100_access.sql` | Sütun izinleri, RLS, iş akışları ve Realtime |
| `20260102000200_storage.sql` | Üç ek özel kova ve nesne politikaları |
| `20260103000000_role_requests.sql` | Doğrulanmış hesaplar, mesleki rol talepleri, karar ve bildirim |
| `20260104000000_adoption.sql` | Sahiplendirme, başvurular, eşleştirme ve mesajlar |
| `20260104000100_conversation_feed.sql` | Özel görüşmelerin listesi |
| `20260105000000_lost_found.sql` | Yayın onayı, bölgesel arama, özel gözlemler ve bildirimler |
| `20260106000000_pet_health.sql` | Dijital kimlik, sağlık erişimi, kilo ölçümleri, özel anı albümü |
| `20260106000100_pet_identity_rules.sql` | QR yenileme, Türkiye saati ve izin süresi denetimi |
| `20260107000000_veterinary.sql` | [Veteriner randevuları](../docs/RANDEVU.md), çalışma saatleri, yorumlar ve takvim yayını |
| `20260108000000_community.sql` | [Sosyal topluluk](../docs/TOPLULUK.md), kayıtlar, engelleme, canlı bildirimler, medya ve denetim |
| `20260108000100_community_visibility.sql` | Metinsiz medya gönderileri ve bildirim görünürlüğü |
| `20260109000000_chat.sql` | [Mesajlar](../docs/MESAJLAR.md), özel kanallar, okundu bilgisi, fotoğraf ve bildirimler |
| `20260110000000_care_volunteering.sql` | [Bakım takvimi, aile izinleri, harcama dağılımı ve yardım başvuruları](../docs/BAKIM.md) |
| `20260111000000_admin_controls.sql` | [Yönetim](../docs/YONETIM.md), askıya alma, etkin hesap politikaları ve işlem geçmişi |
| `20260111000100_admin_views.sql` | Yönetim sorguları, göstergeler, eğilimler ve denetlenebilir medya |
| `20260112000000_notification_center.sql` | [Bildirim merkezi](../docs/BILDIRIMLER.md), hedef kimlikleri, kişisel tercihler ve Realtime |
| `20260112000100_reminders.sql` | Aşı ve görev hatırlatmaları, tekilleştirme ve Supabase Cron |

Yayın sonrasında [zamanlayıcının çalıştığını doğrulayın](../docs/BILDIRIMLER.md#kurulum-ve-zamanlama). PostgreSQL kurulumunda `pg_cron` yoksa sunucudaki zamanlayıcıya `scripts/reminders.sql` dosyasını ekleyin.

Şema değişikliğinden sonra `npx supabase gen types typescript --schema public` komutuyla yerel tipleri üretin. Uzak proje için `--remote` ekleyin. Çıktıyı kontrol ettikten sonra `src/lib/supabase/database.types.ts` dosyasına kaydedin. Uygulama tip takma adları `database.ts` içinde kalır.

## Veri modeli ve erişim sınırları

| Alan | İlişki ve erişim |
| --- | --- |
| Hesap | `auth.users` ile `profiles` bire birdir. İlk rol `owner` olur. Kullanıcı kendi adını ve görsel yolunu değiştirebilir. Rol ataması güvenilir yönetim oturumunda yapılır. |
| Hayvan | `pets` sahibine özeldir. İlan ve randevudaki bileşik anahtar hayvanla sahibinin eşleşmesini zorunlu kılar. Mikroçip tekildir. |
| İlan | `adoption_listings` ve `volunteer_listings` açıkken görünür. `lost_found_listings` için yayın izni gerekir. Sonuçlanan ilanın konumu kaldırılır. `lost_sightings` verisini yalnız bildiren ve ilan sahibi görür. İlan açıklamalarına kişisel bilgi eklemeyin. `favorites` yalnız sahibinindir ve her satır tek ilana işaret eder. |
| Başvuru | `adoption_applications` yalnız başvuran ve ilan sahibine açıktır. Başvuran geri çekebilir, ilan sahibi karar verir. Tek kabul yapılabilir ve kabul ilanı kapatır. |
| Klinik | Yönetici `clinics` ile `veterinarians` eşleşmesini yönetir. Aktif veteriner kendi `availability_slots` saatlerini oluşturur. Haftalık plan `vet_hours` içinde saklanır. `appointments` bir saatte tek aktif randevuya izin verir. İptal veya ret saati serbest bırakır. `appointment_reviews` tamamlanmış randevuya bağlıdır. `vet_calendar_versions` hasta bilgisi içermez. |
| Sağlık | `vaccinations`, `health_records`, `medications` ve `pet_weights` hayvan sahibinindir. Aktif veteriner yalnız süreli `pet_health_grants` izniyle veya onaylı randevudaki açık `share_health` izniyle okuyabilir ve aşı ekleyebilir. [Erişim kuralları](../docs/HAYVANLAR.md) iki iznin ayrı ayrı iptalini açıklar. |
| Kimlik ve albüm | `pet_identity` yalnız sınırlı tanıtım bilgilerini döndürür. `pet_memories` tablosu ve albüm fotoğrafları yalnız hayvan sahibine açıktır. |
| Kişisel takip | `expenses` yalnız hayvan sahibine açıktır. Etkin `care_members` izni, `care_tasks` okuma ve `set_care_done` üzerinden tamamlama durumunu değiştirme hakkı verir. |
| Gönüllülük | Yalnız onaylı barınak kendi ilanlarını yönetir. `volunteer_applications` kayıtlarını başvuran ve ilgili barınak görebilir. |
| Topluluk | `posts` varsayılan olarak üyelere açıktır. Yazar gizli veya herkese açık paylaşımı seçebilir. `social_blocks` iki tarafı da kapsar. `saved_posts` kişiseldir. `comments` ve `likes` üst kaydın görünürlüğüne bağlıdır. `follows` bağlantısını iki taraf görür. |
| Mesaj | `conversations` iki taraf arasında tekildir. `conversation_members` otomatik oluşur. Yalnız üyeler `messages` okuyup gönderebilir. `notifications` alıcıya özeldir. |
| Bildirim | `notifications` ve `notification_preferences` yalnız alıcıya açıktır. `private.reminder_receipts` aynı hatırlatmanın tekrar üretilmesini önler. |
| Yönetim | `admin_events` yalnız etkin yöneticiler tarafından okunabilir. İşlemler tetikleyiciyle kaydedilir. Askı, kimliği doğrulanmış hesapların veri erişimini RLS ve RPC düzeyinde sınırlar. |
| Moderasyon | `reports` tek hedefe bağlanır. Bildiren ve yönetici görebilir. Yalnız yönetici durum değiştirebilir. Yönetici rolü özel mesajlara veya sağlık kayıtlarına genel erişim sağlamaz. |

## Storage yolları

| Kova | Yol | Üst sınır | Okuma |
| --- | --- | --- | --- |
| `avatars` | `kullanıcı-uuid/dosya-uuid` | 800 KiB | Sahibi ve izin verildiğinde engellenmemiş üyeler |
| `pet-photos` | `kullanıcı-uuid/dosya-uuid.jpg` | 5 MiB | Sahibi ve yayımlanmış ilanın bağladığı fotoğraf için herkes |
| `pet-photos` | `kullanıcı-uuid/album/hayvan-uuid/dosya-uuid.webp` | 5 MiB | Yalnız sahibi |
| `post-media` | `kullanıcı-uuid/dosya-uuid.webp` | 8 MiB | Sahibi, gönderiyi okuyabilenler ve denetlenebilir gönderi medyası için yönetici |
| `chat-photos` | `kullanıcı-uuid/görüşme-uuid/dosya-uuid.webp` | 4 MiB | Gönderilene kadar yükleyen, sonra iki üye |
| `health-documents` | `kullanıcı-uuid/hayvan-uuid/dosya-uuid.pdf` | 10 MiB | Sahibi ve süreli paylaşım varsa yalnız ilgili sağlık kaydının yetkili veterineri |

Gönderilerde ayrıca MP4 ve WebM kabul edilir. Uygulamanın yükleme sınırı 3,8 MB değerindedir. Görsellerde JPEG, PNG ve WebP kabul edilir. Sağlık belgelerinde PDF, JPEG ve PNG kabul edilir. UUID’leri küçük harfle üretin. İstemci yalnız kendi klasörüne yükleme ve silme yapabilir. Dosyayı değiştirirken yeni isimle yükleyin, satırı güncelleyin ve eski dosyayı Storage API ile kaldırın. Veritabanı satırı silindiğinde fiziksel nesneler kendiliğinden silinmez. Sağlık belgelerinde her indirmeyi kullanıcının oturumuyla yapın. Uzun ömürlü imzalı bağlantı, sonradan geri alınan izni süre bitimine kadar açık bırakabilir.
