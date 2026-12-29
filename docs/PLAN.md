# Aşamalı geliştirme planı

Her aşama ayrı bir komutla başlatılır. Temel altyapı, kimlik doğrulaması, rol panelleri, QR kimliği, hayvan profilleri, sağlık ve bakım kayıtları, ortak bakım takvimi, harcama grafikleri, gönüllülük ve yardım başvuruları, veteriner erişimi, klinik yönetimi, canlı randevu takvimi, değerlendirmeler, anı albümü, [kişisel bildirim merkezi ve zamanlanmış hatırlatmalar](BILDIRIMLER.md), sosyal topluluk, soru-cevap ve içerik denetimi, sahiplendirme ilanları, başvurular, favoriler, fotoğraflı canlı mesajlaşma, okundu ve yazıyor bilgileri, haritalı kayıp ve bulunan ilanları, gözlem bildirimleri, kural tabanlı eşleştirme ve [yönetici paneli](YONETIM.md) hazır. Aşağıdaki aşamalarda ilgili modüllerin kalan işlemleri tamamlanır.

| Aşama | Kapsam | Kabul ölçütü |
| --- | --- | --- |
| 0 | Mimari, ortak tasarım, Auth, profil, RLS, Storage, Realtime, CI | Kayıt, giriş, profil güncelleme ve çıkış yapılır. Başka hesabın verisi korunur. |
| 1 | Hayvan kaydı, dijital kimlik ve QR | Sahip kayıt ekler, okur, düzenler, siler. İptal edilmiş kod veri göstermez. |
| 2 | Sahiplendirme ve başvurular | Arama, filtreleme, sayfalama, başvuru ve karar akışı çalışır. Aynı ilan için çift kabul engellenir. |
| 3 | Kayıp ve bulunan ilanları | Leaflet üzerinde yaklaşık konum, liste ve durum güncellemesi tutarlıdır. |
| 4 | Mesajlaşma ve bildirimler | İki oturumda WebSocket teslimi, okunma, bağlantı sonrası telafi ve yetkisiz abonelik testi geçer. |
| 5 | Sağlık, aşı takvimi ve veteriner randevuları | İzin iptali anında etkili olur. Çakışan randevular veritabanında engellenir. |
| 6 | Bakım ve harcamalar | Tarih aralığına göre Recharts toplamları kayıtlarla uyuşur. Tutarlar kuruş cinsinden tutulur. |
| 7 | Sosyal topluluk, gönüllülük ve yardım ilanları | Gönderi, yorum, bildirme, engelleme, katılım ve kapatma izinleri sınanır. |
| 8 | Akıllı sahiplendirme eşleştirmesi | Yaşam koşulları ve hayvan ihtiyaçları üzerinden açıklanabilir sıralama yapılır. Kapalı ilan önerilmez. |
| 9 | Yönetici kontrol paneli ve yayın | Hesap doğrulama, askıya alma, moderasyon, işlem geçmişi ve yönetim grafikleri tamamlandı. Yayın öncesi yedek geri yükleme ve erişilebilirlik testleri yapılır. |

Her teslimde migration ve tipler birlikte güncellenir. İzinli ve izinsiz kullanıcı, boş sonuç, geçersiz girdi, bağlantı hatası, mobil ekran ve koyu tema sınanır. Gerçek veri akışı tamamlanmadan bir modül için işlem bağlantısı yayımlanmaz.
