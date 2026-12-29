# PetConnect yayınlama kılavuzu

Bu adımları GitHub deposuna yazma, Supabase projesini yönetme ve Vercel'de proje oluşturma yetkisi olan kişi uygular. Komutları `package.json` bulunan dizinde çalıştırın. Adres örneklerindeki `app.example.com` ve `onizleme.example.com` alanlarını size ait HTTPS adresleriyle değiştirin.

## 1. Ortamları ayırın

| Ortam | Uygulama | Supabase | Ayarlar |
| --- | --- | --- | --- |
| Yerel | `http://localhost:3000` | Supabase CLI ve Mailpit | `.env.local` |
| Preview | Sabit test alan adı | Üretimden ayrı test projesi | Vercel Preview |
| Production | Kalıcı HTTPS alan adı | Yalnız gerçek uygulama için ayrılmış proje | Vercel Production |

Node.js 24 LTS, npm ve Git kullanın. Docker yalnızca yerel Supabase kurulumu ve SQL testleri için gereklidir. ZIP ile başladıysanız arşivi gizli dosyalarla birlikte çıkarın. Komut satırında proje kökünde `.github`, `.githooks`, `.gitignore` ve `.env.example` bulunduğunu kontrol edin.

## 2. Supabase üretim veritabanını hazırlayın

1. [Supabase Dashboard](https://supabase.com/dashboard) üzerinden ayrı bir proje oluşturun. Veritabanı parolasını parola yöneticisinde saklayın. Uygulama ve veritabanı bölgelerini birbirine yakın seçin. **Connect** ekranındaki Project URL ile **Settings → API Keys** içindeki Publishable key aynı projeye ait olmalı.
2. Data API'yi açın. `public` uygulama şeması erişime açık olmalı. `private` şemasını API listesine eklemeyin. Supabase'in Auth, Storage ve Realtime sistem şemalarının mevcut olduğunu kontrol edin.
3. Mevcut bir veritabanında önce yedek ve geri yükleme planını doğrulayın. Yerel migration'ları, uzak geçmişi ve veritabanında elle oluşturulmuş nesneleri karşılaştırın. Özellikle tablolar, tetikleyiciler, Storage kovaları ve Realtime yayın üyeliklerinde çakışma varsa uygulamayı durdurun.

```sh
npm ci
npx supabase login
npx supabase link --project-ref PROJE_REFERANSI
npx supabase migration list --remote
npx supabase db push --remote --dry-run
```

4. CLI 3 ile `--remote` bağlı projeyi hedefler. Yanlış projeye bağlanmışsanız devam etmeden bağlantıyı düzeltin. Yeni projede `20260101000000_accounts.sql` ile başlayıp `20260112000100_reminders.sql` ile biten 20 dosya beklenir. [Dosya sırası ve tablo ilişkileri](../supabase/README.md#migration-sırası) ile karşılaştırın. Sıra doğrulandıktan sonra uygulayın.

```sh
npx supabase db push --remote
npx supabase migration list --remote
```

5. İki sütundaki migration sürümleri eşleşmeli. Geçmiş migration'ları değiştirmeyin. Üretimde reset, `--include-seed`, yerel veritabanı dökümü veya `supabase/tests` çalıştırmayın. Migration'lar sekiz rehber yazısı içerir. Test hesapları ve özel kullanıcı dosyaları üretime taşınmaz. SQL migration'ları Auth panelindeki ayarları güncellemez.

### Salt okunur kontroller

SQL Editor'da aşağıdaki sorguları ayrı ayrı çalıştırın. Temiz kurulumda 41 tablo ve 41 RLS korumalı tablo, beş özel kova ve dokuz yayın üyesi beklenir. Başka uygulamalara ait nesneler varsa yalnız PetConnect kayıtlarını karşılaştırın.

```sql
select count(*) as tablolar, count(*) filter (where relrowsecurity) as rls
from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r';

select id, public, file_size_limit, allowed_mime_types
from storage.buckets
where id in ('avatars','pet-photos','post-media','health-documents','chat-photos');

select tablename from pg_publication_tables
where pubname = 'supabase_realtime' and schemaname = 'public'
order by tablename;

select policyname from pg_policies
where schemaname = 'realtime' and tablename = 'messages';
```

- Her kovanın `public` değeri false olmalı. Boyut ve MIME sınırlarını [Storage tablosuyla](../supabase/README.md#storage-yolları) karşılaştırın. Kovalara genel okuma izni veren ek politikalar eklemeyin.
- Yayında `appointments`, `conversation_members`, `conversations`, `messages`, `notification_preferences`, `notifications`, `profiles`, `social_versions` ve `vet_calendar_versions` olmalı. Özel sohbetlerde `dm_send` ve `dm_receive` politikalarını doğrulayın. İki hesapla mesajlaşma ve üçüncü hesapla erişim engelini sınayın.
- Son migration, uzantı kullanılabiliyorsa Supabase Cron üzerinde `petconnect-reminders` görevini beş dakikada bir çalışacak şekilde oluşturur. **Integrations → Cron** bölümünde görevin etkin olduğunu ve ilk çalışmasının başarılı olduğunu doğrulayın. `pg_cron` kuruluysa SQL Editor üzerinden de kontrol edebilirsiniz.

```sql
select jobid, active, schedule from cron.job where jobname = 'petconnect-reminders';
select d.status, d.start_time, d.end_time
from cron.job_run_details d join cron.job j using (jobid)
where j.jobname = 'petconnect-reminders' order by d.start_time desc limit 5;
```

Görev oluşmamışsa [Cron kurulumu ve harici zamanlayıcı](BILDIRIMLER.md) adımlarını uygulayın. Aynı görev için ikinci bir Vercel Cron tanımlamayın.

## 3. Auth, SMTP ve yönlendirmeleri ayarlayın

1. **Authentication → Providers → Email** bölümünde e-posta ile kaydı ve **Confirm email** seçeneğini açın. Asgari parola uzunluğunu 8, e-posta kodunu 6 hane, geçerliliği 600 saniye olarak ayarlayın.
2. **Authentication → URL Configuration** bölümünde **Site URL** alanına kalıcı kök adresi sonunda eğik çizgi olmadan girin. Vercel adresi henüz oluşmadıysa ilk dağıtımdan sonra bu ekrana geri dönün. Adresi kesinleştirmeden gerçek kullanıcılara kayıt açmayın.
3. **Redirect URLs** alanında yalnız ilgili ortamın tam adreslerini kullanın. Aşağıdaki örnek üretim içindir. Preview projesi için aynı yolları sabit test adresiyle tanımlayın. Üretime localhost, geniş joker karakter veya başka ekiplere ait alan adı eklemeyin.

| Alan | Üretim örneği |
| --- | --- |
| Site URL | `https://app.example.com` |
| Kayıt onayı | `https://app.example.com/eposta-dogrula` |
| Şifre yenileme | `https://app.example.com/sifre-yenile` |
| Önceki onay bağlantıları kullanılıyorsa | `https://app.example.com/auth/onay` |

4. **Authentication → Email Templates** altında **Confirm signup** için [confirmation.html](../supabase/templates/confirmation.html), **Reset password** için [recovery.html](../supabase/templates/recovery.html) içeriğini kaydedin. Şablonlar `{{ .Token }}` ile kod gösterir ve `{{ .SiteURL }}` ile uygulamaya doğrudan bağlantı verir. Bu akışta bağlantı hedefini Site URL belirler. Redirect URLs listesi tek başına e-posta bağlantılarını değiştirmez. Kaydı tamamlanmış kullanıcı e-posta ve şifreyle giriş yapar.
5. **SMTP Settings** üzerinden özel SMTP sağlayıcısını, doğrulanmış gönderici alan adını, portu ve kimlik bilgilerini tanımlayın. SPF ve DKIM kayıtlarını, gönderim limitlerini ve teslimatı kontrol edin. SMTP parolası Supabase'de kalır.
6. Yerelde `supabase/config.jsonc` aynı yolları `http://localhost:3000` altında tanımlar. Ayar değişikliğinden sonra yerel CLI servislerini yeniden başlatın. Yerel e-postalar Mailpit'e gider.

## 4. GitHub'a güvenli ilk gönderim

1. GitHub'da kendi hesabınızda veya yetkili olduğunuz organizasyonda **New repository** ile boş bir **Private** depo açın. Başlangıçta GitHub üzerinden README veya başka dosya üretmeyin. İzinler uygunsa **Settings → Code security** bölümünde secret scanning ve push protection açın.
2. ZIP'ten başladıysanız ve klasörde Git deposu yoksa `git init -b main` çalıştırın. Önceden klonlanmış projede mevcut dal ve `git remote` çıktısını kontrol edin. `git config --get core.hooksPath` başka hook dizini gösteriyorsa denetimleri mevcut yapılandırmayla birleştirin. Yeni klonlarda yerel Git ayarları yeniden yapılır.

```sh
npm run hooks:install
npm run repo:check
git check-ignore .env.local .env.production .vercel/project.json supabase/.temp/project-ref
npm run check
npm run build
git add --all
git diff --cached --stat
git diff --cached --name-only
npm run repo:check
```

3. Yok sayma kontrolünde dört yol da görünmeli. İndekste yalnız boş `.env.example` bulunmalı. Anahtar, gerçek kullanıcı verisi, özel medya, ekran görüntüsü, SQL dökümü veya test oturumu olmamalı. Dosya içeriklerini yerel olarak inceleyin. `.gitignore` önceden izlenen dosyaları çıkarmaz. Yanlış dosyayı `git rm --cached -- DOSYA` ile indeksten çıkarın. Bir sır geçmişe girdiyse gönderimi durdurun, anahtarı iptal edip yenileyin ve ilgili geçmişi temizleyin.
4. `pre-commit` indeksteki içerikleri, `pre-push` gönderilecek commit'lerdeki dosyaları tarar. Kalıp denetimleri tüm kişisel metinleri tanıyamaz. Hook'ları atlamayın. GitHub Actions ancak dosyalar gönderildikten sonra çalışır.
5. Komutlardaki KULLANICI ve DEPO yer tutucularını kendi bilgilerinizle değiştirin. Git Credential Manager veya `gh auth login` kullanın. Erişim belirtecini Git URL'sine koymayın. `origin` zaten doğru depoya bağlıysa ekleme komutunu atlayın.

```sh
git commit -m "PetConnect yayın hazırlığı"
git remote add origin https://github.com/KULLANICI/DEPO.git
git push -u origin main
```

6. GitHub Actions'ta `web` ve `database` işlerinin tamamlandığını doğrulayın. Web işi dosya denetimi, ESLint, TypeScript, test ve derleme çalıştırır. Veritabanı işi geçici Supabase ortamında migration ve pgTAP testlerini çalıştırır. Üretim gizli anahtarlarına gerek yoktur. Uygun planlarda ana dal için bu denetimleri zorunlu yapın.

## 5. Vercel'e bağlayın

1. [Vercel](https://vercel.com/new) hesabınızda **Add New → Project** ile GitHub bağlantısını yetkilendirin. Yalnız ilgili depoyu seçin. Üretim dalı `main`, Framework Preset **Next.js**, Node.js **24.x**, Root Directory ise `package.json` ve `vercel.json` içeren klasör olmalı.
2. [vercel.json](../vercel.json) kurulumda `npm ci`, derlemede `npm run build:vercel` çalıştırır. Dashboard'da bu komutları geçersiz kılacak eski ayarları kaldırın. Output Directory otomatik kalmalı. App Router, SSR, Proxy ve Server Actions için sunucu çalışma zamanı gereklidir.
3. **Settings → Environment Variables** altında aynı adları her ortam için ayrı tanımlayın. Production için iki değer zorunludur. Preview dağıtımı için test projesinin iki değerini ekleyin. Development ortamında üretim bağlantısı kullanmayın.

| Değişken | Kaynak | Production | Preview |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Connect → Project URL | Üretim HTTPS adresi | Test HTTPS adresi |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Settings → API Keys | Üretim Publishable key | Test Publishable key |
| `NEXT_PUBLIC_MAP_PREVIEW` | Harita vekili | `0` veya boş | `0` veya boş |

4. `NEXT_PUBLIC_` değerleri tarayıcı paketine girer. `service_role`, `sb_secret_`, JWT imzalama anahtarı, veritabanı parolası, GitHub ve Supabase CLI belirteçleri, SMTP parolası veya `TEST_PG_PASSWORD` eklemeyin. Veritabanı migration'larını Vercel build komutuna bağlamayın.
5. **Deploy** seçin. **Settings → Domains** altında alan adını, DNS'i ve TLS durumunu doğrulayın. Auth Site URL ve bağlantılarını son HTTPS adresiyle eşleştirin. Bir ortam değeri değişirse doğru ortamı yeniden derleyin. Preview derlemesini üretim ayarlarıyla yeniden derlemeden canlıya taşımayın.

### Bağlantı testi

`npm run env:check` Vercel değişkenlerinin biçimini inceler. Gerçek bağlantı ve politika testi için güvenilir bir terminal oturumuna iki üretim değerini geçici ortam değişkeni olarak yükleyin. Aşağıdaki salt okunur komutlar `.env.local` dosyasını okumaz. Komut geçmişine değerleri yazmayın. İşiniz bitince terminal oturumunu kapatın.

```sh
npm run env:check
node --experimental-strip-types scripts/check-supabase.mjs
```

Beklenen sonuç beş açık tabloya, veteriner dizinine ve topluluk akışına erişim ile 28 özel tabloya anonim erişim engelidir. Yerel geliştirme için `npm run db:check` mevcut `.env.local` dosyasını kullanır.

## 6. Canlıya açmadan önce

- HTTPS üzerinden `/`, `/giris`, `/kayit` ve rehberi açın. Oturumsuz `/panel` girişe dönmeli. Kontrollü bir hesapla kayıt e-postası, kod, giriş, çıkış ve parola yenilemeyi doğrulayın.
- [İlk yönetici atamasını](KIMLIK.md#ilk-yönetici-ve-onay-akışı) doğrulanmış UUID ile bir kez yapın. Kullanıcı formundan yönetici seçilemediğini ve mesleki başvuruların onay beklediğini doğrulayın.
- Test ortamında ikinci hesapla sohbeti, özel belge erişimini, fotoğraf yükleme ve silmeyi, randevu çakışmasını ve bildirimleri deneyin. Gerçek kişisel veriler kullanmayın. Yazma yapan `npm run test:access` yalnız yerel test ortamında çalıştırılmalı.
- Cron geçmişinde başarılı çalışmayı, Realtime bağlantılarını ve Vercel Function loglarında hata bulunmadığını kontrol edin. Cookie, erişim belirteci, sağlık kaydı veya mesaj içeriğini loglara eklemeyin.
- Hata halinde Vercel **Deployments** üzerinden önceki uyumlu dağıtıma dönün. Bu işlem PostgreSQL değişikliklerini geri almaz. Veri tabanı için doğrulanmış yedek veya yeni bir düzeltme migration'ı kullanın. İlk yayında önceki sürüm yoksa erişimi kısıtlayıp düzeltmeden sonra yeniden dağıtın.
