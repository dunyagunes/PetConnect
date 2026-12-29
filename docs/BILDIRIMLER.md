# Bildirim merkezi

Oturum açtıktan sonra üst menüdeki zil simgesine veya paneldeki **Tüm bildirimler ve tercihler** bağlantısına tıklayın. `/bildirimler` tüm rollerde aynı kişisel gelen kutusunu açar. Panel önce okunmamışları gösterir. Merkezde en yeni kayıtlar üsttedir ve sayfa başına 10 kayıt gösterilir.

## Kullanım

- **Okunmamış** sekmesi ve tür filtresi birlikte çalışır. Filtreyi uygulamak için huni simgesine basın.
- Bildirime tıklayınca kayıt okundu olarak işaretlenir ve ilgili sayfa açılır. Onay işareti yalnız okundu bilgisini değiştirir. **Tümünü okundu yap** diğer sayfalardaki ve filtre dışında kalan bildirimleri de kapsar.
- Çöp kutusu yalnız bildirim kaydını siler. Mesajı, başvuruyu veya bakım görevini silmez. Bir mesaj bildirimini okundu yapmak sohbetin okundu bilgisini değiştirmez. Sohbette mesaj okunduğunda karşılık gelen bildirim de kapanır.
- **Bildirim tercihleri** bölümünde 13 türü ayrı ayrı seçin ve **Tercihleri kaydet** düğmesine basın. Varsayılan olarak tümü açıktır. Kapalı türlerde yeni bildirim ve anlık uyarı üretilmez. Önceki kayıtlar korunur. Tercihler hesapla birlikte saklanır.

| Bildirim | Hedef |
| --- | --- |
| Yeni mesaj | İlgili sohbet |
| Sahiplendirme başvurusu ve sonucu | Gelen veya gönderilen başvurunun ayrıntıları |
| Kayıp hayvan gözlemi | İlanın özel gözlem bölümü |
| Randevu | Hayvan sahibinin veya yetkili hekimin randevu görünümü |
| Yaklaşan aşı | İlgili hayvanın aşı takvimindeki kayıt |
| Bakım görevi | Hayvan ve gün seçili bakım takvimi |
| Yorum, beğeni ve takip | Gönderi, yorumlar veya takipçinin profili |
| Ortak bakım ve gönüllülük | Aile, ilan başvuruları veya gönüllünün başvuru listesi |
| Hesap ve sistem | Etkin rolün kontrol paneli |

Eski verilerde hedef kimliği yoksa ilgili liste veya panel açılır. Yeni bildirimlerde bağlantı, veritabanından gelen tür ve kimliklerle oluşturulur. Hedef sayfa erişim yetkisini ayrıca denetler.

## Kurulum ve zamanlama

1. Yönetim paneli kurulmuş projede `npx supabase db push --remote --dry-run` çalıştırıp hedefi denetleyin. Beklenen dosyalar `20260112000000_notification_center.sql` ve `20260112000100_reminders.sql` olur.
2. Yedek ve proje kontrolünden sonra `npx supabase db push --remote` çalıştırın. Ardından uygulamayı yayımlayın. Yeni bir uygulama anahtarı gerekmez.
3. Migration, uzantının mevcut olduğu Supabase ortamında `pg_cron` etkinleştirir ve `petconnect-reminders` işini beş dakikada bir çalışacak şekilde tanımlar. Supabase Cron ekranında işin etkinliğini ve ilk çalışmanın sonucunu kontrol edin. SQL Editor üzerinden de doğrulayabilirsiniz.

```sql
select jobid, jobname, schedule, active
from cron.job where jobname = 'petconnect-reminders';

select start_time, end_time, status, return_message
from cron.job_run_details
where jobid = (select jobid from cron.job where jobname = 'petconnect-reminders')
order by start_time desc limit 5;
```

`pg_cron` bulunmayan PostgreSQL kurulumunda migration uyarı verir. Bu durumda sürekli açık bir sunucuda `scripts/reminders.sql` dosyasını beş dakikada bir çalıştırın. Örneğin sunucuda yalnız bu görev için `private` şemasına USAGE ve `private.run_reminders()` fonksiyonuna EXECUTE izinleri verilmiş PostgreSQL rolüyle bir libpq servis tanımı oluşturun. Parolayı sunucunun erişimi kısıtlanmış parola dosyasında tutun. Aşağıdaki crontab satırında proje yolunu kurulum diziniyle değiştirin.

```cron
*/5 * * * * psql "service=petconnect_reminders" -X -v ON_ERROR_STOP=1 -f /srv/petconnect/scripts/reminders.sql
```

İki zamanlayıcıdan biri yeterlidir. Görev, tarayıcıya veya Next.js sürecine ihtiyaç duymaz. Kapalı tarayıcıda kayıtlar veritabanına yazılır ve kullanıcı tekrar açtığında listelenir. İşletim sistemi bildirimi, e-posta veya SMS gönderilmez.

## Hatırlatma kuralları ve erişim

- Aşı tarihini hayvan sahibi veya yetkili veteriner girer. Türkiye takviminde yarın ve bugün için kayıtlar taranır. Her kayıt ve tarih için yalnız hayvan sahibine bir kez bildirim gider.
- Tamamlanmamış bakım görevlerinde, görev saatinden 60 dakika önce pencere açılır. Kısa kesintiler için görev saatinden 60 dakika sonrasına kadar telafi yapılır. Sahibi ve aktif ortak bakım üyeleri alıcıdır. Görev tamamlandığında veya üyelik kaldırıldığında geçersiz bildirimler temizlenir.
- `private.reminder_receipts` tablosundaki benzersiz anahtar aynı alıcı, tür, kaynak ve zaman için yeniden bildirim oluşmasını önler. Silinen veya o sırada sessize alınmış hatırlatma aynı tarih için yeniden oluşturulmaz. Üç günden eski zamanların işlem kayıtları temizlenir.
- RLS ile yalnız etkin hesabın sahibi bildirimlerini ve tercihlerini okuyup yönetebilir. İstemci doğrudan bildirim ekleyemez ve zamanlayıcıyı çalıştıramaz. Yeni bildirimler ve okundu değişiklikleri alıcıya filtrelenmiş Supabase Realtime kanalıyla izlenir. Silme işlemleri için tercih satırındaki sürüm numarası güncellenir. Bağlantı yeniden kurulduğunda veriler sunucudan okunur.

## Doğrulama

`npm run check`, `npm run build` ve `npm run db:check` komutlarını çalıştırın. Yerel Supabase CLI ortamında `npm run db:test` çalıştırın. `supabase/tests/database/notifications.sql` testleri geçici verilerle aynı işlem içinde çalışıp geri alınır. Zamanlayıcıyı elle çalıştırmak için geliştirme ortamında yetkili bir bağlantıyla `select private.run_reminders()` sorgusunu kullanabilirsiniz. Bu sorgu zamanı gelen bütün hesaplar için gerçek kayıt üretir.
