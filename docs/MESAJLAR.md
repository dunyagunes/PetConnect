# PetConnect mesajları

Üst menüdeki mesaj simgesi `/mesajlar` sayfasını açar. Bir ilandan, topluluk profilinden veya üye aramasından sohbet başlatılabilir. Aynı iki hesap için tek bir konuşma vardır. Ad veya eski mesaj metniyle arama yapılır. En az iki karakter girildiğinde toplulukta görünür gönderisi olan üyeler ve daha önce konuşulan kişiler de aranır. Her sayfada en fazla 20 sohbet, geçmişin her bölümünde en fazla 40 mesaj bulunur.

## Kurulum

1. [Supabase kurulumunu](../supabase/README.md) tamamlayın. Topluluk modülü kuruluysa bekleyen dosya `20260109000000_chat.sql` olmalı. `npx supabase db push --remote --dry-run` çıktısında proje ve değişiklikleri doğruladıktan sonra `npx supabase db push --remote` çalıştırın. Migration eski mesajları ve daha önce kaydedilmiş okuma zamanlarını sıralı okuma konumlarına taşır. Büyük geçmişlerde bu işlem tabloyu kilitleyebileceğinden bakım zamanı planlayın.
2. Storage bölümünde `chat-photos` kovasının özel olduğunu doğrulayın. Realtime yayınına `messages`, `conversations`, `conversation_members` ve `notifications` dahil olmalı. Realtime Authorization için `realtime.messages` üzerinde `dm_send` ve `dm_receive` politikalarını kontrol edin. Başka bir geniş izin politikasıyla bu kuralları geçersiz kılmayın.
3. Uygulama Supabase proje adresi ve yayımlanabilir anahtarı kullanır. `npm run db:check` ve `npm run check` çalıştırın. Yerel Supabase ortamında `npm run db:test` ile `supabase/tests/database/chat.sql` dahil veritabanı testlerini çalıştırın.

## Veri ve bağlantı

- `src/features/chat` içinde ilk görünüm sunucuda yüklenir. Mesaj, okundu ve engelleme işlemleri Server Actions üzerinden oturum sahibinin izinleriyle yapılır. Sunucu, JPG, PNG veya WebP fotoğrafları 3,8 MB sınırıyla kabul eder. Sharp üst veriyi atarak WebP üretir. Mesaja bağlanmadan önce dosyayı yalnız yükleyen, sonrasında yalnız konuşma üyeleri okuyabilir. Fotoğraf isteğinde oturum yeniden kontrol edilir.
- PostgreSQL gönderimleri konuşma içinde sıralar. Aynı kullanıcı ve istemci gönderim kimliği tekrar kullanılırsa ikinci kayıt oluşmaz. Okunma konumu, sekme görünürken son gelen mesaj ekranda göründüğünde ilerler. Tek tik kaydedildiğini, çift tik okunduğunu belirtir. Mesaj bildirimi içerik taşımaz. Bildirim merkezinden bildirimi kapatmak mesajı okundu yapmaz.
- Realtime, Postgres Changes üzerinden RLS ile izin verilen değişiklikleri bildirir. İstemci güncel veriyi yeniden okur. Broadcast yalnız yazma durumunu iletir. Gösterge üç saniye içinde söner. Presence görünür sekmeleri izler. Kanal sayısını sınırlamak için son altı açık iletişim ve seçili görüşme izlenir. Dolayısıyla bir kullanıcının çevrim içi göstergesi ilgili sohbetle sınırlıdır. Mesaj teslimi ve sayaçlar tüm sohbetlerde çalışır.
- `dm:<sohbet kimliği>:<kanal anahtarı>` özel kanalı iki üyeye açıktır. Engelleme her iki yönde gönderimi durdurur, önceki mesajları korur ve kanal anahtarını değiştirir. Engel kaldırılınca anahtar yeniden değişir. Uygulama yöneticisi rolü konuşma erişimi sağlamaz. Uçtan uca şifreleme uygulanmaz.
- Ağ kesildiğinde açık sekmedeki taslak korunur. Kullanıcı yeniden deneyebilir. Yeniden abonelikte geçmiş ve sayaçlar güncellenir. WebSocket erişilemezse görünür sekme dört saniye arayla sunucuyu kontrol eder. Bildirimler uygulama içindedir. Uzak Supabase ortamında tarayıcı doğrudan WebSocket açar. Yerel Supabase ile uzak önizleme kullanıldığında yalnız WebSocket yolu aynı alan adı üzerinden yönlendirilir.

## Kabul testi

1. Ayrı tarayıcı profillerinde iki test hesabı açın. İlkinden ikinciye bir topluluk profili üzerinden yazın. Diğer tarayıcıda başka bir sayfadayken bildirimi ve üst menüdeki sayacı kontrol edin.
2. Sohbeti açıp çift tik, yazıyor göstergesi ve çevrim içi durumunu kontrol edin. Fotoğraf gönderin, alıcıda sayfayı yenileyin ve eski mesaj metnini arayın.
3. Üçüncü bir hesapla aynı sohbeti ve fotoğrafı açmayı deneyin. Her ikisi de erişilemez olmalı. Aynı özel konuya Realtime üzerinden katılım reddedilmeli.
4. Alıcı bir taslak yazdıktan sonra ağını kapatın. Gönderen yeni bir mesaj yollasın. Ağ geri geldiğinde taslağı ve eksik mesajı kontrol edin. Taslağı gönderin, ardından engellemeyi ve engeli kaldırmayı iki tarafta doğrulayın.
