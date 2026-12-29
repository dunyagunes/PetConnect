# Sahiplendirme

## Kurulum

Önce [Supabase kurulumunu](../supabase/README.md) tamamlayın. Önceki altı migration kuruluysa iki yeni dosya uygulanır.

1. `20260104000000_adoption.sql` ilan alanlarını, galeriyi, başvuru kararlarını, arama ve eşleştirmeyi ekler.
2. `20260104000100_conversation_feed.sql` her görüşmenin son mesajını yalnızca üyelerine gösterir.

Yerel ortamda `npx supabase db push` kullanın. Bağlı uzak proje için hedefi `npx supabase db push --remote --dry-run` ile kontrol edip `npx supabase db push --remote` çalıştırın. Önceki ilanlarda bilinmeyen özellikler kendiliğinden doldurulmaz. İlan sahibi bunları düzenleyebilir. Mevcut özel hayvan kartları olduğu gibi kalır. Yeni ortam değişkeni gerekmez.

## Kullanım

- `/ilanlar/sahiplen` açık ilanları 6’şar gösterir. Tüm filtreler ve puan sıralaması PostgreSQL üzerinde, sayfalama başlamadan uygulanır. Filtrelerin ve eşleştirme seçimlerinin URL’de yer aldığını paylaşım yaparken dikkate alın.
- `/adoption/yeni` ile kendi hayvan kartınızı seçin veya yeni kart oluşturun. İlk fotoğraf kapaktır. 1–4 JPG, PNG veya WebP seçilebilir. Tek gönderimde yeni dosyaların toplam sınırı 3,8 MB’tır. Sunucu görselleri doğrular, yönlerini düzeltir ve en uzun kenarı 1600 piksel olan WebP dosyaları olarak özel pet-photos alanına yükler.
- `/adoption/[id]` sayfasında üye başvuru yapabilir, favori ekleyebilir veya ilan sahibine yazabilir. Yalnızca ilan sahibi ilana ait düzenleme ve silme işlemlerini yapabilir. Düzenlemede fotoğraflar çıkarılıp yenileri eklenebilir. İlanı silmek fotoğraflarını, bağlı başvuruları ve favorileri kaldırır. Hayvan kartı ve özel görüşmeler kalır.
- `/adoption/yonetim` sayfasında ilanlar, gelen başvurular ve kendi başvurularınız ayrı sekmelerdedir. Her üye başka birinin açık ilanına bir kez başvurabilir. Kararlar kesindir. Kabul işlemi ilanı kapatır ve bekleyen diğer başvuruları otomatik reddeder. İlan kapanınca başvuran kendi başvurusunda sonucu görür. Hayvan kartının mülkiyeti otomatik aktarılmaz.
- `/mesajlar` son mesaja göre sıralanır. Aynı iki kullanıcı arasındaki mesajlar tek görüşmede toplanır. İlan üzerinden başlatılan mesajda ilan başlığı bulunur. Fotoğraflı sohbet, okunma ve bağlantı yönetimi [mesajlaşma modülünde](MESAJLAR.md) açıklanır.

## Uyum hesabı

Filtreler zorunludur. Akıllı eşleştirmede bahçesiz ev için bahçe isteyen, evde çocuk varsa çocuklarla uyumsuz veya başka hayvan varsa hayvanlarla uyumsuz ilanlar gösterilmez. Aşağıdaki ölçütler kalan her ilan için uygulanır.

| Ölçüt | En yüksek puan | Kural |
| --- | ---: | --- |
| Yaşam temposu | 35 | Aynı enerji düzeyi 35, komşu düzey 18, zıt düzey 0 |
| Ev koşulları | 25 | Uygun konut için 25 |
| Tercih edilen tür | 20 | Tercih belirtildiyse değerlendirilir |
| Çocuklarla uyum | 10 | Evde çocuk varsa değerlendirilir |
| Diğer hayvanlarla uyum | 10 | Evde başka hayvan varsa değerlendirilir |

Alınan puan, geçerli ölçütlerin toplam üst sınırına bölünür ve yüzdeye yuvarlanır. Bilinmeyen değerler puan kazandırmaz. Eşitlik durumunda en yeni ilan önceliklidir. Uyum puanı ilan sahibinin beyanlarına dayalı bir sıralama yardımıdır. Başvuru kararı ilan sahibine aittir.

## Doğrulama

`npm run check` form doğrulamasını ve filtrelerin sayfalar arasında korunmasını sınar. Yerel CLI ortamında `npm run db:test` çalıştırın. `supabase/tests/database/adoption.sql` testlerle birlikte oluşturulan verileri geri alır. Testler erişim sınırlarını, galeri sahipliğini, puanları, başvuruları, bildirimleri ve mesaj gizliliğini kapsar.
