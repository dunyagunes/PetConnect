# Veteriner ve klinik randevuları

Tüm günler ve seans saatleri Türkiye saatine göre gösterilir. Haftalar pazartesi başlar. Veritabanında zamanlar `timestamptz` olarak saklanır.

## İlk takvimi açma

1. Kullanıcı [mesleki rol başvurusunu](KIMLIK.md) tamamlar. Yönetici doğruladığı başvuruyu panelinden onaylar.
2. Yönetici `/klinik-yonetimi` sayfasında etkin bir klinik oluşturur veya var olan kliniği seçer. Adres ve telefon halka açık olacağı için yalnız kurumsal bilgileri girer. Onaylanan hekimi bu klinikle eşleştirip etkinleştirir.
3. Veteriner `/panel/veteriner#kayitlar` bölümünden adını, uzmanlıklarını, tanıtımını ve haftalık çalışma planını düzenler. İlk durumda profili yalnız üyeler görür. Hekim isterse profili, boş saatleri ve değerlendirmeleri ziyaretçilere açabilir.
4. **Müsait saat yayımla** bölümünde tek bir günün aralığını veya seçilen tarihten başlayan yedi günlük planı yayımlar. Seanslar 15, 20, 30, 45 veya 60 dakikadır. Örneğin 09.00–10.00 aralığında 30 dakika seçmek iki saat açar. Geçmiş saatler ve son seansa yetmeyen süre atlanır. Bir çakışma varsa toplu işlem geri alınır.
5. Takvimdeki **Boş ve kapalı saatleri yönet** bölümünde gelecekteki boş saatleri kapatabilir ve yeniden açabilir. Haftalık çalışma planındaki değişiklikler yayımlanmış saatleri veya mevcut randevuları değiştirmez.

## Talep ve muayene

Hayvan sahibi `/veterinerler` sayfasında isim, şehir, uzmanlık veya klinik arar. Profilde günü, saati ve kendisine ait bir hayvanı seçer. Henüz hayvanı yoksa `/pets/yeni` sayfasından ekler. Ziyaret nedenini girip talebi gönderir. `/randevular` sayfası kendi randevularını ve durumlarını gösterir.

| Durum | İzin verilen işlem | Müsaitlik |
| --- | --- | --- |
| Onay bekliyor | Atanan hekim başlangıçtan önce onaylayabilir veya talebi reddedebilir. Sahip iptal edebilir. | Saat ayrılır |
| Onaylandı | Başlangıçtan önce sahip iptal edebilir. Başlangıçtan itibaren atanan hekim tamamlayabilir. | Saat doludur |
| Reddedildi veya iptal edildi | Yeni bir talep oluşturulabilir. Eski kayıt korunur. | Gelecekteki açık saat serbest kalır |
| Tamamlandı | Sahip tek bir puan ve yorum yayımlayabilir, düzenleyebilir veya silebilir. | Yeniden alınamaz |

Veteriner panelinde günlük ve haftalık görünüm, bekleyen talepler ve tamamlanan ziyaretler bulunur. İstatistikler tüm talepleri duruma göre sayar. Boş saatler bugünden itibaren yedi takvim gününü kapsar. Grafik son 7 veya 30 günde gelen talepleri gösterir.

## Gizlilik ve eşzamanlılık

- Hekimlik için onaylı rol, etkin veteriner kaydı ve etkin klinik birlikte gerekir. Yönetici rolü tek başına randevu içeriğine erişim vermez.
- Talep hekimle hayvanın adını, türünü ve ziyaret nedenini paylaşır. Sağlık geçmişi için ek izin gerekir. İsteğe bağlı randevu izni yalnız onaylı randevuda başlangıçtan 24 saat önce açılır ve en geç seans sonunda biter. İptal ve tamamlama bu izni sonlandırır. Ayrı verilen [süreli izinler](HAYVANLAR.md) bağımsızdır.
- Yorum sahibinin adı ve randevu numarası yayımlanmaz. Yorum metnine kişisel veya tıbbi bilgi yazmayın.
- PostgreSQL saat satırını kilitler. Kısmi benzersiz indeks bir seansa ikinci aktif kaydı engeller. GiST kısıtları aynı hekimde çakışan saatleri ve bir hayvanın başka hekimde çakışan aktif randevularını engeller. Bitişi ile bir sonraki başlangıcı aynı olan seanslar geçerlidir.
- Supabase Realtime, `appointments` değişikliklerini RLS kapsamında iletir. Takvime bakanlar için `vet_calendar_versions` yalnız hekim kimliği ve sürüm içerir. Uygulama değişiklikten sonra veriyi oturumun yetkisiyle yeniden sorgular. WebSocket çalışmadığında görünür sayfa 15 saniyede bir yenilenir. Bağlantı varken saat değişimine bağlı kurallar ayrıca dakikada bir kontrol edilir.

## Kurulum ve doğrulama

[Supabase kurulumundaki](../supabase/README.md) migration sırasını izleyin. Hayvan kimliği ve sağlık güncellemelerini uyguladıysanız sıradaki dosya `20260107000000_veterinary.sql`. Yeni ortam değişkeni gerekmez. Önceden randevu içeren bir kurulumda aşağıdaki salt okunur sorguyla çakışmaları denetleyin. Sonuç varsa ilgili kayıtları doğrulayıp çakışmaları çözün. Migration mevcut randevuları otomatik iptal etmez.

```sql
select a.id, b.id
from public.appointments a
join public.appointments b on a.pet_id = b.pet_id and a.id < b.id
join public.availability_slots x on x.id = a.slot_id
join public.availability_slots y on y.id = b.slot_id
where a.status in ('requested','confirmed') and b.status in ('requested','confirmed')
and tstzrange(x.starts_at,x.ends_at,'[)') && tstzrange(y.starts_at,y.ends_at,'[)');
```

Yerel Supabase üzerinde `npm run db:test` çalıştırın. `supabase/tests/database/veterinary.sql` örnek hesapları ve randevuları aynı işlem içinde geri alır. İki sahip hesabında aynı takvimi açın. Talep sonrası saatin her iki listeden kalktığını, iptal veya ret sonrasında geri geldiğini doğrulayın. Veteriner oturumunda onay verip sahibin randevu detayındaki durumun yenilendiğini kontrol edin.
