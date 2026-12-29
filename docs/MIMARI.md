# PetConnect mimarisi

“Her pati bir hikâye, her dost bir bağ.”

Tek bir Next.js App Router uygulaması ve her ortam için ayrı bir Supabase projesi kullanılır. Vercel HTTP isteklerini çalıştırır. Sürekli WebSocket bağlantısını tarayıcı Supabase Realtime ile kurar. Üretim ayarları ve dağıtım adımları [yayınlama kılavuzunda](YAYINLAMA.md) yer alır.

## Klasör yapısı

```text
src/
  app/                    Ortak layout, Türkçe sayfalar ve route handler'lar
    (auth)/               Giriş, kayıt
    auth/                 E-posta onayı
    adoption/             İlan detayı, oluşturma, düzenleme ve başvurular
    topluluk/             Akış, keşfet, profil, gönderiler, sorular ve moderasyon
    veterinerler/         Klinik ve hekim arama, dinamik profil ve randevu
    randevular/           Sahibin randevuları ve değerlendirmeleri
    klinik-yonetimi/      Yöneticiye özel klinik ve hekim eşleştirme
    pets/                 Özel profiller, düzenleme ve dosya erişimi
    kimlik/[token]/       Sınırlı QR kimliği
    kayip/                Kayıp ve bulunan ilanları, düzenleme ve gözlem yönetimi
    ilanlar/[tur]/        Filtreli ilan dizini
    bildirimler/          Kişisel bildirim merkezi ve okunmamış sayısı
    bakim/                Takvim, harcamalar ve aile izinleri
    gonulluluk/           İlanlar, başvurular ve barınak yönetimi
    mesajlar/[id]/        Üyelere özel görüşme
    hesap/                Oturum gerektiren profil
    rehber/[slug]/        Genel bilgilendirme
  components/
    ui/                   shadcn/ui tabanlı bileşenler
  features/               İş alanına göre sorgu, eylem, doğrulama ve arayüz
    adoption/             Sahiplendirme, eşleştirme ve ilandan sohbet başlatma
    notifications/        Realtime oturumu, bildirim hedefleri, okundu ve tercih kontrolleri
    admin/                Yönetim tabloları, kararlar ve istatistik grafikleri
    care/                 Bakım, gider ve gönüllülük eylemleri ve grafikler
    chat/                 Mesaj geçmişi, fotoğraflar, okundu bilgisi, Broadcast ve Presence
    pets/                 Dijital kimlik, sağlık, bakım, ölçüm, albüm ve paylaşım
    community/            Sosyal işlemler, medya, takip, bildirimler ve engelleme
    vets/                 Çalışma planı, takvim, hasta kayıtları, randevu eylemleri ve Realtime
    lost/                 Leaflet haritası, ilan ve gözlem eylemleri
    account/              Oturum ve profil
  lib/
    supabase/             SSR, tarayıcı, oturum yenileme ve şema tipleri
  proxy.ts                İstek başına çerez yenileme ve erken yönlendirme
public/                   Yerel görseller
supabase/
  migrations/             Sıralı SQL değişiklikleri, izinler, RLS
  tests/                  Veritabanı izolasyon testleri
docs/                     Tasarım kararları ve yol haritası
.github/workflows/        Temiz kurulum, kalite ve derleme denetimi
```

## İstek ve veri akışı

- Server Components veri okur. Tema, etkileşimli form, dosya ve canlı abonelik gibi tarayıcı özellikleri küçük Client Components içinde kalır. Leaflet ve Recharts ilgili aşamada istemcide ihtiyaç üzerine yüklenir.
- Proxy, Supabase Auth çerezlerini yeniler. Her korumalı sayfa ve Server Action kullanıcıyı tekrar doğrular. Mutasyonlar Zod doğrulaması, yetki kontrolü, kullanıcı oturumuyla SQL veya Storage işlemi ve görünüm yenilemesi sırasını izler. Yetki gerektiren yanıtlar ortak önbelleğe girmez.
- PostgreSQL son erişim kararını RLS ve sütun izinleriyle verir. Kimlik auth.users üzerinden gelir. Yeni profil daima hayvan sahibi olur. Kullanıcının düzenleyebildiği metadata yetki vermez. İlk yönetici ataması güvenilir SQL oturumunda yapılır. Mesleki rol onayları için role_requests tablosu ve yalnız yöneticiye açık karar işlemi kullanılır.
- Profil görseli özel Storage alanında kullanıcı kimliğiyle başlayan dizinde tutulur. Realtime değişiklik bildirimi gelince oturum sahibinin profili yeniden okunur. Bağlantı tekrar kurulduğunda veriler tazelenir.
- Modül listelerinde URL parametreleri Zod ile sınırlandırılacak. Arama için indeksli PostgreSQL sorguları, izinli filtre ve sıralama alanları, eşitlikte id ile kararlı sayfalama kullanılacak. Yoğun akışlarda imleç tercih edilecek.
- Paylaşılabilir QR bağlantısı iptal edilebilir rastgele belirteçle sınırlı kimlik sunacak. Sağlık kayıtları, kesin konum ve özel mesajlar genel profilden ayrı tutulacak. Veteriner erişimi süreli onay gerektirir.
- [Randevu sisteminde](RANDEVU.md) çakışmaları PostgreSQL engeller. Özel randevular ve hasta verisi içermeyen takvim güncellemeleri ayrı Realtime abonelikleri kullanır.

- [Bildirimler](BILDIRIMLER.md) PostgreSQL tetikleyicilerinden ve zamanlanmış hatırlatma görevinden gelir. Realtime yalnız alıcının verilerini izler.
- [Mesajlar](MESAJLAR.md) kalıcı verileri PostgreSQL ve özel Storage kovasından alır. Geçici durumlar üyelik denetimli özel kanallarla iletilir.
- [Topluluk](TOPLULUK.md) özel medya için oturum yetkisini, Realtime için yalnız izin verilen gönderilerin sürümlerini ve kişisel bildirimleri kullanır.

## Yetki modeli

| Rol | Başlangıç | İlgili modüller açıldığında |
| --- | --- | --- |
| Hayvan sahibi | Kendi hesabı | Kendi hayvanları, ilanları, başvuruları ve randevuları |
| Veteriner | Kendi hesabı | Kendi randevuları ve izinli sağlık kayıtları |
| Hayvan barınağı | Kendi hesabı | Kurumuna ait hayvan, ilan, başvuru ve yardım kayıtları |
| Yönetici | [Yönetim paneli](YONETIM.md) ve kendi hesabı | İstatistikler, askı, rol onayları, şikâyetler, ilan ve içerik denetimi, işlem kayıtları |

Mesajlara yalnızca konuşma üyeleri erişir. Yöneticiye otomatik olarak özel konuşma ve sağlık verisi erişimi verilmez. Yeni tablo eklenirken RLS, rol testleri, yabancı anahtar indeksleri ve veri silme davranışı aynı değişiklikte ele alınır.
