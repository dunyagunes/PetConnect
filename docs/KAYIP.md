# Kayıp ve bulunan hayvanlar

## Kurulum ve mevcut kayıtlar

[Supabase bağlantı kılavuzu](../supabase/README.md) ile doğru projeyi bağlayın. Sahiplendirme ve görüşme migration’larından sonra `supabase/migrations/20260105000000_lost_found.sql` uygulanır. Yeni bir uygulama anahtarı gerekmez. Uzak hedefte önce bekleyen değişiklikleri inceleyin.

```sh
npx supabase db push --remote --dry-run
npx supabase db push --remote
npm run db:check
```

**Mevcut ilanlar otomatik olarak yayımlanmaz.** Önceki ilanların sahibi, İlanlarım bölümünde açık ilanını düzenleyip türü, ilçeyi ve harita noktasını tamamlar. Fotoğrafı yeniden yükler ve herkese açık yayımlamayı onaylar. Migration örnek veri içermez.

## Kullanım

- **Kayıp ve Bulunanlar** bölümünde `/ilanlar/kayip` adresinden isim, ayırt edici özellik, hayvan türü, il, ilçe ve durumla arayın. Haritayı taşıyıp yakınlaştırdıktan sonra **Bu alanda ara** seçeneği görünür bölgeyi filtrelere ekler. Filtreyi **Harita alanı ×** ile kaldırabilirsiniz. Sonuçlanan ilanlarda harita noktası bulunmaz.
- **İlan oluştur** seçeneğinde `/kayip/yeni` adresinden Kayıp veya Bulunan türünü seçin. Türkiye saatini kullanın. Şehir seçimi haritayı ortalar. İğneyi sürükleyebilir veya haritanın merkezini seçebilirsiniz. Konum izni isteğe bağlıdır ve tarayıcıda HTTPS ya da localhost gerektirir.
- **Gördüğümü bildir** ile başka bir üyenin açık ilanına özel not, zaman ve konum iletin. Bildirim alan üye panelindeki bağlantıdan veya `/kayip/ilanlarim` sayfasından gözlemleri açar. İlan sahibi gözlemciye yanıt verebilir. **İlan sahibine mesaj yaz** doğrudan özel görüşme başlatır.
- **Sahibine kavuştu** işlemi ilanın harita koordinatlarını siler, yeni bildirim ve ilandan sohbet başlatma işlemlerini kapatır. Sonuçlanan ilan fotoğrafı ve açıklamasıyla erişilebilir kalır. **İlanı sil** ilanı, bağlı gözlemleri, bildirimleri ve favorileri siler. Uygulama başka kaydın kullanmadığı fotoğrafı Storage üzerinden kaldırır. Özel görüşmeler iki tarafın mesaj kutusunda kalır.

## Veri sınırları

- Next.js Server Actions doğrulanmış oturumu denetler. Değişiklik ve silme işlemlerinde ilan sahibi ve revizyon birlikte kontrol edilir. RLS kullanıcıları kendi ilanlarıyla sınırlar. Veritabanında ilan türü `lost` veya `found` olur. `resolved` durumu bu türün önüne geçer.
- Açık ilanın koordinatları en çok iki ondalık basamakla kaydedilir. Bu yaklaşık bir kilometrelik ızgaradır. 800 metrelik çember olası bölgeyi temsil eder. Mahalle veya ev adresi istenmez. Üyelerin profil ve iletişim bilgileri ilanla birlikte gösterilmez.
- Sunucu fotoğraf dosyasını doğrular, yeniden kodlar ve EXIF konum verisini kaldırır. İlan formunda sınır 3,8 MB’tır. Kişisel bilgiler için metin denetimi yaygın biçimleri yakalar. Fotoğrafa yazılmış bilgileri ve gizlenmiş adresleri güvenilir biçimde tespit edemez. Fotoğraf ve metni göndermeden önce kontrol edin.
- Gözlem koordinatları beş ondalıkla ayrı `lost_sightings` tablosuna kaydedilir. RLS yalnız bildiren ile ilan sahibine okuma izni verir. Bildirim metni gözlem içeriğini veya koordinatı taşımaz. Özel harita ayrıntısı isteğe bağlı açılır.
- Leaflet harita zemini tarayıcıdan OpenStreetMap sunucularına istek gönderir. Bu sağlayıcı IP adresini ve görüntülenen harita bölgesini görebilir. Not ve iletişim bilgileri harita sağlayıcısına iletilmez. Yüksek trafikte [harita kullanım koşullarına](https://operations.osmfoundation.org/policies/tiles/) uygun kapasite sağlanmalıdır.
- `find_lost` filtrelenmiş listeyi ve harita verilerini aynı kurallarla getirir. Listede sayfa başına 6, yönetimde 10 kayıt bulunur. Haritada en güncel 250 açık ilan gösterilir. İğneler yakınlıklarına göre gruplanır. Daha fazla sonuç için bölgeyi daraltın.

## Doğrulama

`npm run check` uygulama kontrollerini çalıştırır. Yerel Supabase CLI ortamında `npm run db:test` komutuyla `supabase/tests/database/lost.sql` dahil tüm pgTAP testlerini çalıştırın. SQL testlerinin oluşturduğu veriler işlem sonunda geri alınır. Depolama ve mesaj teslimi için ayrı test hesaplarıyla bir ilan açın, ikinci hesaptan bildirim gönderin ve üçüncü hesapla özel bilgilerin görünmediğini kontrol edin.
