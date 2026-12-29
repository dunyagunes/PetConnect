# Dijital kimlik ve sağlık

## Kurulum

[Supabase bağlantısını](../supabase/README.md) yapılandırın. Önceki dokuz migration sonrasında `20260106000000_pet_health.sql` ve `20260106000100_pet_identity_rules.sql` uygulanır. Uygulama ve veritabanı değişikliklerini aynı sürümde yayımlayın.

```sh
npm ci
npx supabase db push --remote --dry-run
npx supabase db push --remote
npm run db:check
npm run check
npm run build
```

Uzak hedefi ve bekleyen dosyaları gerçek uygulama adımından önce doğrulayın. Ek gizli anahtar gerekmez. Yerel CLI ve Supabase çalışırken `npm run db:test` izole pgTAP testlerini yürütür. Migration dosyaları örnek hesap veya sağlık kaydı eklemez.

## Profiller ve QR kimliği

- **Panelim → Patili dostlarım** ile `/pets` dizinine girin. **Yeni dost ekle** bir hayvan profili oluşturur. İlk kilo girilirse o günün ölçümü aynı veritabanı işleminde eklenir. Sonraki ölçümleri Kilo sekmesinden yönetin.
- Özel `/pets/[id]` sayfasında profil bilgilerini, QR kodunu ve kayıtları görebilirsiniz. Yeni profil formunda sınırlı kimlik paylaşımı seçilidir. Seçimi kaldırabilirsiniz. Önceden kayıtlı profillerde paylaşım kapalı başlar. **QR paylaşımını yönet** ile bağlantı oluşturun, yenileyin veya devre dışı bırakın.
- **QR indir** tarayıcının geçerli alan adına ait bağlantıyı SVG dosyası olarak kaydeder. Etikete bastırmadan önce kalıcı HTTPS alan adınızda indirip başka bir cihazla açın. Yerel geliştirme veya geçici önizleme adresinden basılan kod kendiliğinden üretim alan adına taşınmaz.
- **Kimliği aç** ziyaretçiye `/kimlik/[token]` sayfasını gösterir. Bağlantıdaki rastgele değer, özel hayvan kimliğinden bağımsızdır. Ziyaretçi yalnız ad, tür, cins, cinsiyet ve küçük fotoğrafı görebilir. Fotoğraftan dosya üst verileri çıkarılır. Kimlik alanlarına veya fotoğrafın içine telefon, adres, mikroçip numarası ve tıbbi bilgi koymayın.
- **Profili düzenle → Profili sil** kayıtları, belgeleri, anıları ve masrafları da kaldırır. Uygulama, bağlı ilan veya randevusu olan hayvanların profilini silmeyi engeller.

## Sağlık ve günlük bakım

| Bölüm | Kullanım |
| --- | --- |
| Aşılar | Uygulama ve planlanan tarih alanlarından en az birini elle girin. Sistem tarih, doz veya tedavi önermez. Yeni aşı kaydı kendi başına eski bir planı kapatmaz. Plan gerçekleştiğinde mevcut kaydı düzenleyin. |
| İlaçlar | Ad, kullanım notu, başlangıç ve varsa bitiş tarihini girin. |
| Sağlık geçmişi | Başlık, tarih ve not ekleyin. Veteriner veya klinik alanı dolu kayıtlar ziyaret olarak görünür. Her kayda bir belge eklenebilir. Düzenlerken yenisini yüklemek mevcut dosyayı değiştirir. |
| Kilo | Bir güne bir tartım girilir. Recharts son 90 ölçümü gerçek tarih aralıklarıyla gösterir. Geçmiş kayıtlar sayfalanır. |
| Bakım | Tarih ve saat belirleyin. Görevi tamamlayabilir veya yeniden açabilirsiniz. |
| Anılar | Fotoğraf, tarih ve not ekleyin. Albüm sahibine özeldir. |

İstanbul saati kullanılır. Kontrol paneli bugünden itibaren en yakın beş planlanan aşı ile tamamlanmamış beş bakım görevini gösterir. Fotoğraf ve belge başına form sınırı 3,8 MB’tır. Fotoğraflar JPG, PNG veya WebP olabilir. Sağlık belgelerinde ayrıca PDF kabul edilir. PDF tür ve sınır denetimi kötü amaçlı dosya taraması sağlamaz.

## Veterinere erişim verme

**Erişim** bölümünde onaylı ve aktif bir klinikle eşleşmiş veterineri seçin, 24 saat, 7 gün veya 30 gün için izni onaylayın. Her izin tek hayvan içindir. Veteriner **Paylaşılan hastalar** bölümünden temel profili, kilo geçmişini, aşıları, ilaçları, ziyaretleri ve belgeleri görür. Aşı kaydı ekleyebilir. Mevcut kayıtların düzenlenmesi ve silinmesi sahibine aittir. Mikroçip, anı albümü ve bakım görevleri paylaşılmaz. Yönetici rolü sağlık erişimi sağlamaz.

Randevu için açılmış sağlık paylaşımı ayrı bir izin kaynağıdır. Yalnız onaylı randevu için, başlangıçtan 24 saat önce başlayarak bitişe kadar geçerlidir. Bir veterinerin tüm erişimini kaldırmak için **Erişim** sekmesinde süreli izni ve varsa randevu iznini de kapatın. RLS her istekte izin, klinik, hekim rolü ve süre denetimi yapar. İznin geri alınması sonraki istekleri engeller. Önceden görüntülenen veya indirilen kopyaları geri alamaz.
