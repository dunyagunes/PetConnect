# PetConnect

**Her pati bir hikâye, her dost bir bağ.**

PetConnect, evcil hayvan sahiplerini, veterinerleri, barınakları ve gönüllüleri bir araya getiren Türkçe bir platformdur. Bir hayvana yuva bulma, kayıp ilanı yayınlama, günlük bakım ve sağlık geçmişi takibi, randevu alma ve toplulukla iletişim tek hesap üzerinden yürütülür.

**Kurulum için** [yerel geliştirme](#yerel-geliştirme) bölümüne, **ilk yayın için** [Supabase, GitHub ve Vercel kılavuzuna](docs/YAYINLAMA.md) geçin. Depo canlı yayın veya bağlı bir üretim hesabı içermez.

## Teknolojiler

- Next.js 16 App Router, React 19, TypeScript, Server ve Client Components, Server Actions ve `src/proxy.ts`
- Tailwind CSS 4, shadcn/ui, Lucide, Leaflet ve OpenStreetMap, Recharts ve QRCode React
- Supabase PostgreSQL, Auth, Storage, Realtime, Cron, `@supabase/ssr`, Zod ve Sharp
- Node.js 24 LTS, npm, ESLint, Node testleri, pgTAP, Playwright Core ve axe-core

[Mimari ve klasörler](docs/MIMARI.md) · [Geliştirme planı](docs/PLAN.md) · [Test raporu](TEST_REPORT.md)

## Kullanıcı rolleri

| Rol | Panel | Yetki |
| --- | --- | --- |
| Hayvan sahibi | `/panel/hayvan-sahibi` | Kendi hayvanları, sağlık ve bakım, ilanlar, başvurular ve randevular |
| Veteriner | `/panel/veteriner` | Onay ve etkin klinik eşleştirmesinden sonra çalışma saatleri, randevular ve izin verilen hasta kayıtları |
| Barınak | `/panel/barinak` | Yönetici onayından sonra gönüllü, mama ve bakım desteği ilanları ve başvuruları |
| Yönetici | `/panel/yonetici` | Rol doğrulama, hesap askısı, [ilan ve içerik denetimi, şikâyetler ve işlem geçmişi](docs/YONETIM.md) |

Yeni üyeler `owner` rolünde başlar. Mesleki başvuru sonuçlanana kadar bu rol korunur. Yönetici ataması kullanıcı formundan yapılamaz. [İlk yönetici kurulumu](docs/KIMLIK.md#ilk-yönetici-ve-onay-akışı) doğrulanmış tek bir hesap üzerinden yapılır. Yöneticiye özel sohbetler veya sağlık kayıtları için genel okuma yetkisi verilmez.

## Veri tabanı yapısı

[20 sıralı migration](supabase/migrations/) ile `public` şemasında 41 uygulama tablosu oluşturulur. `auth.users.id` ile `profiles.id` bire bir eşleşir. İlişkiler yabancı anahtarlar, kısıtlar ve indekslerle korunur. Server Actions oturumu ve girdileri doğrular. PostgreSQL RLS politikaları ve sütun izinleri erişimi sınırlar.

| Alan | Temel tablolar ve ilişkiler |
| --- | --- |
| Hesap ve yönetim | `profiles`, `role_requests`, `reports`, `admin_events` |
| Hayvan, sağlık ve bakım | `pets` ile ilişkili `vaccinations`, `medications`, `health_records`, `pet_health_grants`, `pet_weights`, `pet_memories`, `care_members`, `care_tasks`, `expenses` |
| İlanlar | `adoption_listings` → `adoption_applications`, `lost_found_listings` → `lost_sightings`, `volunteer_listings` → `volunteer_applications`, `favorites` |
| Klinik | `clinics`, `veterinarians`, `vet_hours`, `vet_calendar_versions`, `availability_slots` → `appointments` → `appointment_reviews` |
| Topluluk | `posts`, `comments`, `likes`, `saved_posts`, `follows`, `social_blocks`, `social_versions` |
| İletişim ve içerik | `conversations`, `conversation_members`, `messages`, `notifications`, `notification_preferences`, `guides` |

[Supabase kılavuzu](supabase/README.md) beş özel Storage kovasını, veri erişimini ve migration sırasını açıklar. `private` şemasında ayrıcalıklı yardımcı fonksiyonlar ve hatırlatma tekrarlarını önleyen kayıtlar bulunur. Bu şemayı Data API'ye açmayın.

## Özellikler ve sayfalar

[Topluluk kılavuzu](docs/TOPLULUK.md) medya paylaşımını, keşfet akışını, bakım sorularını, takip ve engelleme işlemlerini ve yönetici denetimini açıklar. Topluluğa `/topluluk` sayfasından ulaşılır.

- [Dijital kimlik ve sağlık kılavuzu](docs/HAYVANLAR.md) çoklu profilleri, QR paylaşımını, bakım ve sağlık kayıtlarını, anıları ve veteriner erişimini açıklar. Oturum açtıktan sonra `/pets` sayfasını kullanın.
- `/ilanlar/sahiplen` ve `/ilanlar/kayip` açık ilanları başlık ve şehir filtreleriyle listeler. Kalp düğmesi işlemleri oturum gerektirir. Favoriler panelden kaldırılabilir.
- [Bakım, harcamalar ve gönüllülük](docs/BAKIM.md) için `/bakim` ve `/gonulluluk` sayfalarına gidin. Aile üyelerine görev izni verilebilir. Harcamalar yalnız hayvan sahibine açıktır.
- [Mesajlarım](docs/MESAJLAR.md) üzerinden özel sohbet, fotoğraf paylaşımı, okundu bilgisi, kullanıcı engelleme ve anlık bildirimler kullanılabilir.
- [Kayıp ve bulunan ilanları](docs/KAYIP.md) için haritadan alan seçilebilir. Üyeler ilan açabilir, özel gözlem bildirebilir ve mesajlaşabilir. İlan sahipleri işlemlerini `/kayip/ilanlarim` üzerinden yönetir.
- [Veteriner ve klinik randevuları](docs/RANDEVU.md) için `/veterinerler` dizininden hekim seçilir. Ziyaretçiler, hekimin paylaşmayı seçtiği profili ve boş saatleri görebilir. `/randevular` ve üyelere açık topluluk gönderileri giriş gerektirir. Başarı hikâyeleri editoryal içeriktir.
- `/panel` etkin role yönlendirir. **Ctrl K** veya **⌘ K** panel aramasını açar. Paneldeki zil, okunmamışlara öncelik vererek 20 bildirim gösterir. [Bildirim merkezi](docs/BILDIRIMLER.md) tüm geçmişi, okundu ve silme işlemlerini, 13 tür için kişisel tercihleri ve Supabase Cron hatırlatmalarını içerir. Grafikler İstanbul saatine göre 7 veya 30 günlük verileri gösterir. Sahipler halen kayıtlı favori ilanlarının eklenme tarihini, barınaklar oluşturdukları sahiplendirme ilanlarını, veterinerler randevu taleplerini ve yöneticiler altı aylık platform hareketlerini izler.
- [Sahiplendirme kılavuzu](docs/SAHIPLENDIRME.md) ilan oluşturma ve yönetimi, akıllı eşleştirme, mesajlar ve başvurular için adımları içerir. Supabase Storage dosyaları `/medya` altında kullanıcının kendi erişim izinleriyle sunulur. Paylaşılan önbelleğe yazılmaz. Uzak bir tarayıcı yerel Supabase adresine erişemiyorsa açık panel her 30 saniyede sunucudan yenilenir. Uzak Supabase projesiyle Realtime kullanılır.
- Boş veritabanında ilanlar ve gönderiler için boş durum gösterilir. Geliştirme ortamındaki örnek ilanlar, klinikler ve gönderiler üretime otomatik taşınmaz.

## Yerel geliştirme

Node.js 24 LTS, npm ve yerel Supabase için Docker kullanın. Kilit dosyası Supabase CLI 3 sürümünü içerir.

```sh
npm ci
npx supabase start
npx supabase status
cp -n .env.example .env.local
```

`.env.local` içine yalnızca `NEXT_PUBLIC_SUPABASE_URL` için API adresini ve `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` için `sb_publishable_` ile başlayan yayımlanabilir anahtarı girin. CLI çıktısındaki diğer anahtarları kopyalamayın. Proje Supabase’in yeni yayımlanabilir anahtar biçimini kullanır. Uzak bir geliştirme projesi kullanırken Docker adımlarını atlayabilir, aşağıdaki migration adımlarını uygulayabilirsiniz.

```sh
npm run dev
```

Uygulamayı http://localhost:3000 üzerinde açın. Yerel kayıt ve parola yenileme kodları için http://127.0.0.1:54324 adresindeki Mailpit’i kullanın. Bu posta kutusunu ve CLI çıktısını paylaşmayın. Ortam değişkenleri yokken yalnızca herkese açık, uygulamayla birlikte gelen rehber yazıları okunabilir. Kayıt ve giriş sunulmaz. Bağlantı yapılandırıldığında rehber PostgreSQL üzerinden çalışır. Veri tabanı hataları statik içerikle gizlenmez.

Geliştirme ortamında yeni migration dosyalarını `npx supabase db push` ile uygulayın. Mevcut bir veri tabanına uygulamadan önce tablo ve şema çakışmalarını inceleyin. Özellikle `public.profiles`, `public.guides` ve `avatars` için temiz bir Supabase projesi tercih edilir.

## Kimlik doğrulama

[Kimlik doğrulama kılavuzu](docs/KIMLIK.md) altı haneli e-posta kodu, SMTP, ilk yönetici ataması, rol onayı ve panel yollarını açıklar. Uzak Supabase ortamında e-posta doğrulamasını açıp iki Türkçe e-posta şablonunu kurun. Yeni kullanıcılar hayvan sahibi olarak başlar. Veteriner ve barınak yetkileri yönetici kararıyla verilir.

Uygulama, tarayıcı ve sunucuda oturum sahibinin yetkisiyle çalışır. Ayrıcalıklı anahtar gerekmez. Üye kendi profilindeki ad, fotoğraf ve topluluk tercihlerini güncelleyebilir. Rol ve askı bilgilerini doğrudan değiştiremez. Her yeni modül ayrıca kendi RLS kurallarını ve sunucu yetki denetimlerini içermelidir.

## Doğrulama

```sh
npm run db:check
npm run check
npm run db:test
npm run build
npm start
```

İlk komut Supabase bağlantısını, ikincisi ESLint, TypeScript ve Node testlerini kontrol eder. Üçüncü komut yerel Supabase ve pgTAP gerektirir. Tarayıcıda iki sekmeyle aynı oturumu açın, birinde adı değiştirin ve diğerinde yenilendiğini doğrulayın. Özel alana bir fotoğraf yükleyip kaldırın. Çıkıştan sonra `/hesap` girişe yönlendirmelidir.

### Arayüz denetimi

Üretim derlemesi çalışırken ikinci bir terminalde `npm run test:ui` komutunu çalıştırın. Komut, Chromium ve axe-core ile 11 herkese açık sayfada 320, 390, 820 ve 1440 piksel genişliklerini kontrol eder. Masaüstünde açık, telefonda koyu temayı tarar. Klavyeyle içeriğe geçişi, mobil menüyü açmayı ve Escape ile odağı geri almayı da sınar. Gerekirse `BASE_URL` ile uygulama adresini ve `CHROME_PATH` ile Chromium dosya yolunu belirtin.

Otomatik kontrollerin ardından dört kullanıcı rolünün menülerini, takvimlerini ve formlarını klavyeyle deneyin. Ekran okuyucuyla alan adlarını, hata mesajlarını, grafik değerlerini ve canlı bildirimleri kontrol edin. Tarayıcıyı %200 yakınlaştırarak uzun başlıkları ve sayfa düzenini inceleyin.

Herkese açık rehber listesi Supabase üzerinden anonim olarak okunur ve beş dakika önbelleğe alınır. Aramalar, kullanıcı profilleri, özel medya ve sağlık verileri bu ortak önbelleğin dışındadır. Aynı sunucu isteğinde yinelenen hesap okumaları istek süresince paylaşılır.

Harita standart kurulumda OpenStreetMap'e doğrudan bağlanır. Dış ağa yalnızca sunucunun çıkabildiği yerel geliştirme ortamında derlemeden önce `NEXT_PUBLIC_MAP_PREVIEW=1` ayarlanabilir. Bu seçenek yalnızca geçerli OpenStreetMap görsel koordinatları için yerel bir uç nokta açar. Node.js 24'te gerekiyorsa sunucuyu `NODE_USE_ENV_PROXY=1 NODE_USE_SYSTEM_CA=1 npm start` ile çalıştırın. Üretimde `NEXT_PUBLIC_MAP_PREVIEW` değerini boş veya `0` bırakın.

## GitHub ve Vercel ile yayınlama

1. Üretim için ayrı bir Supabase projesi oluşturun. CLI ile giriş yapın ve hedefi bağlayın. Migration geçmişini, yedeği ve kuru çalıştırmayı kontrol edin.

```sh
npx supabase login
npx supabase link --project-ref PROJE_REFERANSI
npx supabase migration list --remote
npx supabase db push --remote --dry-run
```

2. Doğru projede beklenen değişiklikleri gördükten sonra `npx supabase db push --remote` çalıştırın. Üretime örnek hesap, seed, yerel SQL dökümü veya özel dosya taşımayın. E-posta şablonlarını, SMTP'yi, Auth adreslerini, Realtime ve Cron'u [yayınlama kılavuzuna](docs/YAYINLAMA.md) göre ayarlayın.
3. Proje kökünde Git deposunu hazırlayın. `npm run hooks:install` bu depoda `.githooks` dizinini etkinleştirir. Başka hook'larınız varsa önce birleştirin. `npm run repo:check` ve `npm run check` çalıştırın. Gönderilecek dosyaları inceleyip GitHub'da kendi özel deponuza gönderin. Her yeni klonda hook'ları tekrar etkinleştirin.
4. Vercel'e depoyu aktarın. Kök dizin `package.json` ile aynı olmalı. Next.js ve Node.js 24.x seçin. [vercel.json](vercel.json) kurulum için `npm ci`, derleme için `npm run build:vercel` kullanır. Çıktı dizinini otomatik bırakın.
5. Vercel **Environment Variables** ekranında **Production** için aşağıdaki değerleri girin. **Preview** ve **Development** için ayrı geliştirme projesi kullanın.

| Değişken | Üretim değeri |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Connect ekranındaki HTTPS Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Aynı projenin `sb_publishable_` ile başlayan yayımlanabilir anahtarı |
| `NEXT_PUBLIC_MAP_PREVIEW` | `0` veya tanımsız |

6. Vercel'de Deploy komutunu verin. Kalıcı HTTPS alan adını Supabase Site URL ile eşleştirin. Değişen ortam değerleri için yeniden derleyin. Kayıt, e-posta doğrulama, giriş, parola yenileme ve iki hesapla veri izolasyonu kontrollerini tamamlayın.

**Gizlilik.** `.env.local`, hizmet anahtarı, veritabanı parolası, SMTP parolası ve erişim belirteçleri GitHub'a gönderilmemeli. Uygulama `service_role` anahtarı kullanmaz. Tüm `NEXT_PUBLIC_` değerleri tarayıcıda görülebilir. Git kontrolleri belirli dosya ve anahtar kalıplarını yakalar. Göndermeden önce gerçek kişi bilgileri için içeriği ayrıca gözden geçirin.

[Adım adım yayınlama, kontrol ve geri dönüş](docs/YAYINLAMA.md) · [GitHub Actions iş akışı](.github/workflows/ci.yml)

## Görsel kaynaklar

Manrope ve Lora yazı tipleri yerel paketlerden gelir. Ana görsel bu proje için yapay zekâyla üretildi. [Rehber fotoğraflarının kaynakları](docs/GORSELLER.md) ayrıca listelenmiştir.
