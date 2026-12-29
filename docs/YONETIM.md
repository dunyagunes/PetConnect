# PetConnect yönetici paneli

## Kurulum

1. [Supabase kurulumunu](../supabase/README.md) tamamlayın. İlk yönetici için [kimlik kılavuzundaki](KIMLIK.md#ilk-yönetici-ve-onay-akışı) doğrulanmış kullanıcı kimliğini kullanan adımı uygulayın. Kayıt formunda yönetici seçeneği yoktur.
2. Bakım modülü kurulu bir projede `npx supabase db push --remote --dry-run` ile hedefi kontrol edin. Sıradaki dosyalar `20260111000000_admin_controls.sql` ve `20260111000100_admin_views.sql` olmalıdır. Yedeği kontrol ettikten sonra `npx supabase db push --remote` çalıştırın. Oturum kontrolü de yeni veritabanı fonksiyonunu kullandığından uygulamayı bu iki dosyadan sonra yayımlayın.
3. Yönetici hesabıyla giriş yapın ve `/panel/yonetici` sayfasını açın. Sıradan bir kullanıcıyla aynı adrese girildiğinde kullanıcının kendi paneli açılır. Anonim istekler giriş ekranına yönlenir.

## Göstergeler

| Kart | Hesaplama |
| --- | --- |
| Toplam kullanıcı | Askıya alınanlar dahil tüm profiller |
| Aktif ilan | Açık sahiplendirmeler, yayımlanmış açık kayıp ve bulunan ilanları, etkin barınakların süresi dolmamış açık yardım ilanları. Yönetimin gizledikleri hariç tutulur. |
| Sahiplendirilen hayvan | Sahiplendirildi durumuna gelen ilanlardaki farklı hayvan sayısı |
| Sahibine kavuşan kayıp | Kayıp olarak açılıp sonuçlanan ilan sayısı. Bulunan ilanları bu sayıya eklenmez. |
| Veteriner ve barınak | İlgili rolü almış hesaplar. Bekleyen başvurular hariç tutulur. |
| Randevu | İptaller dahil tüm randevu kayıtları |
| Topluluk gönderisi | Özel ve gizlenmiş gönderiler dahil toplam kayıt sayısı |

Aylık grafik, İstanbul saatine göre içinde bulunduğunuz ayı ve önceki beş ayı kapsar. Randevular talebin oluşturulduğu ayda sayılır. Halka grafik aktif ilanların türlerine göre dağılımını gösterir.

## İşlemler

Tablolarda metin veya kayıt kimliğiyle arama yapabilirsiniz. Tür, durum, sıralama ve sayfa bilgileri bağlantıda korunur. Sunucu sayfa başına 10 kayıt döndürür. Arama bağlantıları e-posta gibi kişisel bilgiler içerebilir. Bu bağlantıları paylaşmayın.

- **Kullanıcılar** ekranında **Askıya al** veya **Askıyı kaldır** seçin. Yönetici hesapları bu işlemden korunur. Askıya alma mevcut ilanları kaldırmaz. Gereken ilanları ayrıca inceleyin.
- **İlan denetimi** üzerinden bir ilanı gizlediğinizde ilan sahibine kısıtlama gösterilir. Kısıtlama kaldırıldığında önceki ilan durumu korunur.
- **Şikâyetler** ekranında hedef kaydı inceleyin. Kararı ertelemek için **İncelemeye al** seçin. Gönderi ve yorumlarda **İçeriği kaldır** hedefi gizler. Diğer hedeflerde **Sonuçlandır** yalnız bildirimi kapatır. İlan veya hesap kısıtlamasını ilgili bölümden uygulayın. Özel mesaj şikâyetinde yalnız şikâyet gerekçesi gösterilir.
- **İçerik denetimi** herkese veya üyelere açık gönderiler ile yorumlarını içerir. Geçerli bir şikâyet nedeniyle gizlenen içerik için **Kararı incele** bağlantısını izleyin. Bir kararı geri almak, başka bir geçerli kararı kaldırmaz.
- **Hesap doğrulama** ekranında **Ayrıntılar** bölümünü açın. Veterinerin sicilini veya barınağın kaydını ilgili kurumdan teyit edin. Onaylanan rol hemen etkinleşir. Ret sonrası yeniden başvuru yapılabilir. Onaylanan veteriner için klinik eşleştirmesi ayrı bir adımdır.
- **İşlem kayıtları** ekranında karar veren yönetici, hedef kimliği, işlem, gerekçe ve zamanı inceleyebilirsiniz. Karar pencerelerinde 5–400 karakterlik gerekçe gerekir. Gerekçeye kişisel mesaj veya sağlık bilgisi yazmayın. Klinik, hekim eşleştirme ve önceki API üzerinden izinli durum güncellemeleri için sistem varsayılan açıklama kaydeder.

## Erişim ve sınırlar

Sunucu hesabı ve rolü yeniden okur. Karar fonksiyonu çağıranın kimliğini oturumdan alır. PostgreSQL rolü ve beklenen kayıt durumunu sınar. Başarılı değişiklik ve denetim kaydı aynı işlemde yazılır. Uygulama yöneticisi işlem kayıtlarını değiştiremez veya silemez. Yönetici rolü özel konuşmaları, sağlık belgelerini veya muayene notlarını okuma yetkisi sağlamaz.

Askı PetConnect düzeyindedir. Supabase Auth hesabı korunur ve Auth doğrudan çağrıldığında oturum üretebilir. Uygulama askıdaki kullanıcıyı oturumdan çıkarır. RLS, korumalı fonksiyonlar, depolama ve özel kanal erişim kuralları mevcut kimlik belirteçleriyle işlem yapılmasını da sınırlar. Önceden indirilmiş veriler geri alınamaz. Yeni tablolar ve ayrıcalıklı fonksiyonlar eklerken etkin hesap kontrolünü de ekleyin.

Yerel testler için `npm run check`, `npm run db:test`, `npm run db:check` ve `npm run build` çalıştırın. `supabase/tests/database/admin.sql` geçici kullanıcıları ve kararları aynı işlemde geri alır.
