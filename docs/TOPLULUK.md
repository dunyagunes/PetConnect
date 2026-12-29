# PetConnect Topluluk

## Paylaşım ve keşif

- `/topluluk` en yeni gönderileri, `/topluluk/takip` takip edilen hesapları gösterir. Arama, gönderi metni ve yazar adında çalışır. Konu ve içerik türü filtreleri adres çubuğunda saklanır. Sunucu akışta altı, keşfette on iki kayıt getirir.
- `/topluluk/yeni` sayfasında metin veya tek bir fotoğraf ya da kısa video paylaşılabilir. Eklenen medyaya açıklama yazılabilir. Paylaşımı düzenlemek, medyayı değiştirmek veya gönderiyi silmek için karttaki üç nokta menüsü kullanılır.
- `/topluluk/kesfet` görsel ızgara, `/topluluk/populer` etkileşime göre sıralanmış akış sunar. Bir beğeni bir puan, görünür bir yorum iki puan getirir. Eşitlikte yeni gönderi önce gelir. Bu iki listede kişisel gönderiler yer almaz.
- `/topluluk/sorular` bakım sorularını ve yanıtlarını bir araya getirir. Soru metni zorunludur. Üyelerin deneyimleri hekim görüşü yerine geçmez.
- `/topluluk/uye/[id]` sayfasında üye adı, isteğe bağlı biyografi, takipçi ve takip sayıları ile ziyaretçinin görebildiği gönderiler bulunur. Kullanıcı kendi profilinde hesap fotoğrafını topluluğa açabilir. Ad ve fotoğraf `/hesap` sayfasından değiştirilir.
- `/topluluk/kayitlar` yalnız oturum sahibinin kaydettiği gönderileri gösterir. `/topluluk/bildirimler` yeni yorumları, takipleri ve beğenileri içerir. Bildirimler kontrol panelinden de açılır.

## Görünürlük

| Seçim | Okuyabilenler |
| --- | --- |
| Üyeler | Varsayılan ayardır. Engelleme ilişkisi olmayan oturum açmış hesaplar okuyabilir. |
| Yalnız ben | Yazarın kendisi |
| Herkese açık | Oturum açmadan ad, paylaşım, medya ve etkileşim sayıları görülebilir. Yorum metinlerini okumak ve etkileşim kurmak için üyelik gerekir. |

Mevcut kayıtların paylaşım tercihi korunur. Profil fotoğrafını paylaşma seçeneği başlangıçta kapalıdır. Sağlık belgeleri, e-posta ve mikroçip bilgileri topluluk profilinde yer almaz.

Kullanıcıyı engellemek karşılıklı takibi kaldırır. İki taraf oturum açtığında birbirinin profilini ve paylaşımlarını göremez, birbirine yeni özel mesaj gönderemez. Önceki yazışmalar korunur. Herkese açık içerikler çıkış yapıldığında da görülebilir. `/topluluk/engeller` sayfasından engel kaldırılabilir. Önceki takip otomatik başlamaz.

## Şikâyet ve moderasyon

Üyeler başka birinin gönderi veya yorumundaki üç nokta menüsünden **Şikâyet et** seçeneğini kullanır. `/topluluk/denetim` yöneticiyi [Şikâyetler](YONETIM.md) bölümüne yönlendirir. Yönetici bildirimi incelemeye alabilir, geçersiz sayabilir veya içeriği gizleyebilir. Ayrı bir içerik denetimi ekranı herkese veya üyelere açık gönderiler ve yorumlar üzerinde işlem yapılmasını sağlar. Kararla birlikte yönetici kimliği ve zaman kaydedilir. Karar geri alınsa bile başka geçerli kaldırma kararı bulunan içerik gizli kalır. Denetim, gönderiyi ve ilişkili medyayı normal okuyuculardan gizler. Yazarın kendi Storage klasörüne erişimi korunur.

## Teknik kurulum ve doğrulama

[Supabase kurulumunu](../supabase/README.md) izleyin. Randevu modülü kuruluysa iki yeni migration sırasıyla `20260108000000_community.sql` ve `20260108000100_community_visibility.sql` dosyalarıdır. Yeni ortam değişkeni gerekmez.

- `post-media` özel kalır. Yükleme tek dosya için 3.800.000 baytla sınırlıdır. Bu sınır Next.js Server Actions için ayrılan 4 MB istek boyutunun altında kalır. Fotoğraflar JPEG, PNG veya WebP biçiminden WebP olarak yeniden kodlanır. MP4 ve WebM için MIME ve dosya başlığı denetlenir. Video dönüştürülmez, oynatma tarayıcının kodek desteğine bağlıdır. Özel konum veya kişisel veri içeren videoları yüklemeden önce temizleyin.
- Uygulama medyayı oturum yetkisiyle `/medya/post-media/…` üzerinden sunar. Video uç noktası tekli HTTP Range isteklerini destekler. Silme ve değiştirme işlemlerinde kullanılmayan dosya Storage API üzerinden kaldırılır.
- `supabase_realtime` yayını `social_versions` ve `notifications` tablolarını içerir. Her beğeni veya yorum değişimi gönderinin sürümünü artırır. İstemci görünür kayıtları tekrar okur. Realtime ulaşılamazsa görünür sekme 15 saniyede bir yenilenir. Görünürlük kaybında yeni olay alınamayabileceği için bağlantı açıkken de dakikada bir erişim kontrolü yapılır.
- `npm run db:check`, `npm run check` ve `npm run build` komutlarını çalıştırın. Yerel Supabase üzerinde `npm run db:test` ile RLS, engelleme, moderasyon, filtre ve bildirim testlerini çalıştırın. Test hesapları işlem sonunda geri alınır. Migration dosyaları örnek gönderi veya hesap eklemez.
