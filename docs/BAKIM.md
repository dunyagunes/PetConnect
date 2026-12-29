# Bakım, harcamalar ve gönüllülük

## Takvim ve aile

1. Kontrol panelinde **Bakım ve harcamalar** bağlantısını açın. `/bakim` ekranında dostunuzu ve takvimden bir günü seçin. İleri ve geri okları ayı değiştirir.
2. **Bakım görevi ekle** bölümünden bakım türünü, görevi ve Türkiye saatiyle zamanını girin. Mama, yürüyüş, banyo, tüy bakımı, ilaç veya diğer seçilebilir. Tarih ve saat kullanıcı tarafından belirlenir. İlaç görevi sağlık kaydı oluşturmaz.
3. **Tamamla** veya **Yeniden aç** ile günün sayacını güncelleyin. Sayılar bekleyen görevleri, onay işareti bütün görevlerin tamamlandığı günleri gösterir. Hayvan profilindeki bakım sekmesi aynı kayıtları kullanır.
4. Ortak bakım için aile üyesi `/bakim?sekme=aile` bölümündeki **Hesap kodum** değerini hayvan sahibine iletir. Bu tanımlayıcı oturum açma veya doğrulama kodu değildir. Hayvan sahibi aynı bölümden hayvanı seçip davet gönderir. Davet edilen kullanıcı bildirim alır ve **Aile** bölümünde daveti kabul eder veya reddeder.
5. Kabul edilen izin o hayvanın geçmiş ve gelecek görevlerini okuma, tamamlama ve yeniden açmayı kapsar. Görev başlıklarına gizli sağlık bilgisi eklemeyin. Aile üyesi görev oluşturamaz, metni değiştiremez veya görevi silemez. Sağlık, kimlik ve harcama erişimi verilmez. Sahip izni kaldırabilir, üye ayrılabilir. İki hesabın birbirini engellemesi paylaşımı kaldırır.

## Harcama takibi

`/bakim?sekme=harcamalar` sayfasında hayvanı seçin. Tutarı lira olarak girin. Örneğin 125,90 değeri 12590 kuruş olarak saklanır. Kayıt harcama tarihinin ait olduğu ayda görünür. **Düzenle** veya **Sil** ile kaydı değiştirebilirsiniz. Altı aylık toplamlar ve seçili ayın kategori dağılımı sayfalama uygulanmadan PostgreSQL üzerinde hesaplanır. Sadece hayvan sahibi kayıtları ve grafikleri görebilir. Ödeme alınmaz, para transferi yapılmaz.

## Gönüllülük

- Ziyaretçiler `/gonulluluk` sayfasında şehir ve ihtiyaç türüyle açık ilanları arayabilir. Profil adı, şehir ve ilan metni herkese görünür.
- Onaylı barınak **İlanlarım** bölümünden gönüllü, mama, bakım, malzeme, ulaşım veya geçici yuva ilanı açar. Son başvuru tarihi isteğe bağlıdır. Süresi geçen ilanın tarihini düzenleyin. Kapalıysa **Yeniden aç** ile yayımlayın.
- Giriş yapmış kullanıcı kendi ilanı dışında bir ilana bir kez başvurabilir. Başvuru mesajı ve profil adı yalnız başvurana ve ilgili barınağa açıktır. Barınak **Başvuruları incele** üzerinden kabul veya ret kararı verir. Kabulden sonra özel mesajla iletişim kurabilir.
- Başvuran **Başvurularım** üzerinden sonucu izler, bekleyen veya kabul edilen başvurusunu geri çekebilir. İlan kapansa bile başvurunun yapıldığı tarihteki başlık ve barınak adı korunur. Aynı ilanda geri çekilen başvuru yinelenemez.

## Kurulum ve doğrulama

[Supabase kurulumunu](../supabase/README.md) izleyin. Mesajlaşma sürümünün ardından `20260110000000_care_volunteering.sql` dosyasını uygulayın. Eski görevler Diğer türüyle korunur. Önceden açılmış, barınak rolü taşımayan hesapların yardım ilanları artık yayında görünmez.

`npm run check` doğrulama, tutar dönüşümü ve takvim testlerini yürütür. `npm run db:check` anonim erişim sınırlarını kontrol eder. Yerel Supabase üzerinde `npm run db:test` ile `supabase/tests/database/care.sql` dahil bütün pgTAP testlerini çalıştırın. Test verileri geri alınır.
