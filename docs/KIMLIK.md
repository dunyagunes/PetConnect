# PetConnect kimlik doğrulaması

## Kurulum

1. Proje kökünde `npm ci` çalıştırın. Uygulamanın iki yayımlanabilir değişkenini [Supabase kılavuzuna](../supabase/README.md) göre `.env.local` içinde ayarlayın. Uygulama, yönetici işlemlerinde de giriş yapmış kişinin erişim belirtecini kullanır.
2. Yerel CLI ortamını `npx supabase start` ile çalıştırın. Var olan yerel projede `npx supabase db push` ile eksik migration’ları uygulayın. E-posta ayarları değiştiyse CLI ile ortamı durdurup yeniden başlatın. Yerel testlerde postaları `npx supabase status` çıktısındaki Mailpit adresinden okuyun. Bu kutuyu internete açmayın.
3. Bağlı uzak projede önce `npx supabase db push --remote --dry-run` ile hedefi ve dosyaları inceleyin. Ardından `npx supabase db push --remote` çalıştırın. Rol başvuruları için `20260103000000_role_requests.sql`, sahiplendirme için bunu izleyen iki migration gereklidir.
4. Uzak projede Authentication ayarlarından e-postayla kaydı ve **Confirm email** seçeneğini etkinleştirin. Şifre alt sınırını 8 karakter, e-posta kodunu 6 hane, kod ömrünü 600 saniye olarak ayarlayın. Site URL alanına ilgili ortamın tam adresini girin. Üretimde HTTPS ve doğrulanmış bir göndericiyle SMTP kullanın.
5. Authentication → Email Templates altında **Confirm signup** için [üyelik şablonunu](../supabase/templates/confirmation.html), **Reset password** için [şifre şablonunu](../supabase/templates/recovery.html) kullanın. Her iki HTML gövdesinde de `{{ .Token }}` bulunmalıdır. Önerilen e-posta konuları “PetConnect üyeliğini doğrula” ve “PetConnect şifre yenileme kodu” şeklindedir. SQL migration’ları uzak Auth ayarlarını ve şablonları değiştirmez.
6. `npm run db:check` ile bağlantıyı, `npm run check` ile uygulama testlerini kontrol edin. Yerel Supabase ortamında `npm run db:test` ile pgTAP testlerini çalıştırın. `npm run dev` ile siteyi başlatın.

## Sayfalar ve güvenlik

| Adres | İşlev |
| --- | --- |
| `/kayit` | Hesap türü, ad, e-posta ve şifre alınır. Mesleki başvuru için kurum adı ile kayıt numarası gerekir. |
| `/eposta-dogrula` | Kayıt kodu doğrulanır. Gerektiğinde yeni kod gönderilir. |
| `/giris` | Kayıt tamamlandıktan sonra yalnızca e-posta ve şifreyle giriş yapılır. Yarım kalan kayıtlar `/kayit` sayfasından tamamlanabilir. |
| `/sifremi-unuttum` | E-posta adresine şifre yenileme kodu istenir. Kayıtlı ve kayıtsız adresler için aynı ekran gösterilir. |
| `/sifre-yenile` | Kod, yeni şifre ve tekrar alanı doğrulanır. Geçici kurtarma oturumu sunucuda kalır. Başarıdan sonra kullanıcı yeniden giriş yapar. |
| `/panel` | Kullanıcının veritabanındaki etkin rolüne yönlendirir. |
| `/hesap` | Görünen ad ve özel profil fotoğrafı düzenlenir. |
| `/cikis` | Bu cihazdaki oturum, form gönderilince kapanır. |

Yeni e-posta şablonları giriş belirteçlerini URL’ye eklemez. Önceki kayıt onay bağlantıları için `/auth/onay` yolu korunur. Şifre yenileme sonrasında Supabase oturumlarının yenileme belirteçleri iptal edilir. Daha önce verilen JWT’ler süreleri dolana kadar geçerli kalabilir.

Next.js Proxy oturumu yeniler ve korumalı sayfalarda erken yönlendirme yapar. Sunucu bileşenleri ile yetkili Server Actions kullanıcıyı Supabase Auth üzerinden yeniden doğrular ve profili okur. RLS ve sütun izinleri doğrudan API çağrılarını da sınırlar. Browser istemcisi Realtime aboneliklerinde kullanılır.

## İlk yönetici ve onay akışı

Önce güvenilir yönetici adayı hayvan sahibi olarak kayıt olup e-postasını doğrular. Projenin yetkili operatörü Authentication → Users içinde doğru kullanıcı kimliğini kontrol eder. SQL Editor içinde aşağıdaki yer tutucuyu değiştirip sorguyu yalnız o hesap için çalıştırır. Tek satır döndüğünü kontrol edin.

```sql
update public.profiles p
set role='admin'
from auth.users u
where p.id=u.id and p.id='<YÖNETİCİ_UUID>'::uuid
  and u.email_confirmed_at is not null and p.role='owner'
  and not exists(select 1 from public.role_requests r where r.applicant_id=p.id and r.status='pending')
returning p.id,p.role;
```

Yönetici hesabı için varsayılan parola veya otomatik ilk kullanıcı ataması yoktur. Yönetici [Hesap doğrulama](YONETIM.md) bölümünde (`/panel/yonetici?bolum=dogrulama`) adayın adını, doğrulanmış e-postasını, kurumunu ve sicil veya kayıt numarasını inceler. Kurum kayıtlarının doğruluğu yönetici tarafından ilgili kurumdan teyit edilir.

Başvuru, e-posta doğrulamasıyla oluşur. Daha önceden üye olan hayvan sahipleri de `/panel/hayvan-sahibi` üzerinden başvurabilir. İnceleme sırasında ve ret sonrasında etkin rol `owner` kalır. Retten sonra yeniden başvurulabilir. Onay, rol değişikliği, karar zamanı, yönetici kimliği ve kişisel bildirim aynı veritabanı işleminde kaydedilir. Yönetici sadece bekleyen bir başvuruyu onaylayabilir veya reddedebilir. Hedef rol değiştirilemez.

Onaylanan kullanıcı `/panel/veteriner` veya `/panel/barinak` yoluna erişebilir. Veteriner hesabı onayı ile klinik kaydı ayrı işlemlerdir. Yönetici `/klinik-yonetimi` üzerinden hekimi etkin bir klinikle eşleştirdikten sonra hekim [randevu takvimini](RANDEVU.md) açabilir.

## Doğrulama listesi

- Oturum açmadan `/hesap` ve tüm panel adreslerinin girişe döndüğünü kontrol edin.
- Hayvan sahibi olarak kayıt olun. Hatalı kodu ve yeniden gönderimi deneyin. Doğru koddan sonra profil adını ve fotoğrafı değiştirin.
- Çıkış yapın. Şifre yeniledikten sonra eski şifreyle girişin reddedildiğini ve yeni şifrenin çalıştığını kontrol edin.
- İki ayrı tarayıcı oturumunda yönetici ve adayla oturum açın. Veteriner başvurusunu onaylayın. Barınak başvurusunu reddedin, yeniden başvurun ve onaylayın. Başka rolün paneline geçilemediğini doğrulayın.
- `supabase/tests/database/roles.sql` rol yükseltme, erişim, tekil başvuru ve onay işlemlerini sınar. Veriler test sonunda geri alınır.
