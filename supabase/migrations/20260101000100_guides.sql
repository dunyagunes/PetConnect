-- Yazılar herkese açıktır. İstemcinin yazma yetkisi yoktur.
create table public.guides (
  slug text primary key,
  position smallint unique not null,
  category text not null,
  title text not null,
  intro text not null,
  photo text not null check (photo ~ '^[0-9]+$'),
  steps jsonb not null check (jsonb_typeof(steps)='array'),
  search_text text generated always as (
    lower(translate(title || ' ' || intro || ' ' || category,'IİÇĞÖŞÜ','ıiçğöşü'))
  ) stored
);
alter table public.guides enable row level security;
revoke all on public.guides from public,anon,authenticated;
grant select on public.guides to anon, authenticated;
create policy read_guides on public.guides for select to anon,authenticated using (true);
insert into public.guides (slug, position, category, title, intro, photo, steps)
select item->>'slug',ord,item->>'category',item->>'title',item->>'intro',item->>'photo',item->'steps'
from jsonb_array_elements($content$
[
  {
    "slug": "yeni-dostunla-ilk-gun",
    "category": "Sahiplenme",
    "photo": "155205",
    "title": "Yeni dostunla evde ilk gün",
    "intro": "Bir köpeğin yeni bir evi tanıması zaman alır. İlk günün en değerli hediyesi, etrafı kendi hızında keşfedebilmesidir.",
    "steps": [
      [
        "Sakin bir köşe hazırla",
        "Mama ve su kaplarını ulaşabileceği bir yere koy. Yatağını kapı trafiğinden uzağa yerleştir. Kabloları ve yutabileceği küçük nesneleri kaldır."
      ],
      [
        "İlk turu kısa tut",
        "Eve girmeden önce tasması takılıyken kısa bir tuvalet molası ver. Ardından tek bir odadan başlayın. Yanına gelmesini bekle ve dinlenirken ona alan bırak."
      ],
      [
        "Alıştığı düzeni öğren",
        "Önceki bakım vereninden mama türünü, öğün saatlerini ve varsa sağlık belgelerini al. İlk veteriner muayenesi için randevu planla."
      ]
    ]
  },
  {
    "slug": "kedilerin-vucut-dili",
    "category": "Davranış",
    "photo": "157386",
    "title": "Kedinin beden dili sana ne anlatıyor?",
    "intro": "Kuyruğun ucundaki küçük bir hareket bile ipucu verir. Kulakları, gözleri ve duruşu bir arada okumak daha güvenilir bir yol.",
    "steps": [
      [
        "Selamlaşmayı ona bırak",
        "Dik bir kuyruk ve gevşek bir duruş yaklaşmaya açık olduğuna işaret edebilir. Elini uzatıp bekle. Teması o başlatsın."
      ],
      [
        "Kısa bir ara ver",
        "Severken kuyruk hızla sallanıyor, kulaklar yana dönüyor veya sırt kasları seğiriyorsa dur ve uzaklaşabileceği bir yol bırak."
      ],
      [
        "Değişiklikleri izle",
        "Ani saklanma, iştahsızlık veya dokunmaya karşı yeni başlayan hassasiyet sağlık sorunuyla ilişkili olabilir. Veterinerine danış."
      ]
    ]
  },
  {
    "slug": "kopeklerle-guvenli-yuruyus",
    "category": "Günlük Yaşam",
    "photo": "154819",
    "title": "Keyifli ve güvenli yürüyüşler için 3 ipucu",
    "intro": "Her yürüyüş dostunun çevreyi koklayıp tanıması ve seninle iletişim kurması için bir fırsat.",
    "steps": [
      [
        "Çıkmadan önce kontrol et",
        "Göğüs tasmasının rahat oturduğunu, klipslerin kapandığını ve künyedeki iletişim bilgilerinin güncel olduğunu kontrol et."
      ],
      [
        "Rotayı birlikte seçin",
        "Sıcakta serin saatleri ve gölgeyi tercih et. Yanında su taşı. Hızını köpeğinin temposuna göre ayarla, koklamak için durduğunda bekle."
      ],
      [
        "Mesafeyi koru",
        "Başka bir köpekle karşılaştığınızda önce sahibinden izin al. Taraflardan biri geri çekiliyorsa karşılaşmayı kısa kes."
      ]
    ]
  },
  {
    "slug": "tavsan-bakimi",
    "category": "Bakım",
    "photo": "158511",
    "title": "Tavşanın için huzurlu bir yaşam alanı",
    "intro": "Tavşanlar koşmaya, saklanmaya ve kemirmeye ihtiyaç duyar. Güvenli bir oda düzeni bu davranışlara yer açar.",
    "steps": [
      [
        "Zemini düzenle",
        "Kaymayan, kolay temizlenen bir zemin seç. Elektrik kablolarını erişim dışına taşı ve zehirli olabilecek bitkileri kaldır."
      ],
      [
        "Keşif alanı kur",
        "İki çıkışı olan bir kutu veya tünel yerleştir. Kemirmeye uygun malzemeler sun. Suya ve uygun kuru ota sürekli erişimi olsun."
      ],
      [
        "Her gün gözlemle",
        "Yemeyi bırakması veya dışkı miktarında belirgin azalma acil değerlendirme gerektirebilir. Tavşanlarla çalışan bir veterinere hemen ulaş."
      ]
    ]
  },
  {
    "slug": "kedi-ve-kopek-tanisma",
    "category": "Davranış",
    "photo": "145077",
    "title": "Kedi ve köpeği adım adım tanıştırmak",
    "intro": "İlk karşılaşmadan önce her iki dostunun da kendine ait güvenli bir alanı olsun.",
    "steps": [
      [
        "Kokuyla başla",
        "Ayrı odalarda birkaç gün geçirmelerine izin ver. Kullandıkları örtüleri değiştirerek birbirlerinin kokusunu tanımalarını sağla."
      ],
      [
        "Bariyer kullan",
        "Güvenli bir kapı arkasından kısa görsel temaslar kur. Köpeğin tasmasını tut. Kedinin çıkabileceği yüksek bir alanı açık bırak."
      ],
      [
        "Acele etme",
        "Kovalama, donma ya da yoğun havlama olursa mesafeyi artır. Güven oluşana kadar onları yalnız bırakma."
      ]
    ]
  },
  {
    "slug": "kedi-oyunlari",
    "category": "Günlük Yaşam",
    "photo": "151488",
    "title": "Evde kedinle oynayabileceğin oyunlar",
    "intro": "Kısa oyunlar kedinin avlanma davranışını güvenle sergilemesine yardımcı olur.",
    "steps": [
      [
        "Saklanma kutusu yap",
        "Zımba ve bantları çıkarılmış bir kutuya iki geniş giriş aç. Bir oyuncağı girişin hemen dışından yavaşça geçir."
      ],
      [
        "Oyuncağı yakalamasına izin ver",
        "Olta oyuncağını senden uzağa doğru hareket ettir. Oyunun sonunda yakalayıp tutmasına fırsat ver. İpi oyun sonrasında kaldır."
      ]
    ]
  },
  {
    "slug": "veteriner-ziyareti",
    "category": "Bakım",
    "photo": "162800",
    "title": "Veteriner ziyaretine nasıl hazırlanmalı?",
    "intro": "Taşıma çantasını ve gerekli belgeleri önceden hazırlamak ziyaret gününü kolaylaştırır.",
    "steps": [
      [
        "Çantayı tanıdık hâle getir",
        "Çantayı günler öncesinden açık bırak. İçine sevdiği bir örtüyü koy. Kısa denemelerle gönüllü olarak girmesini destekle."
      ],
      [
        "Sorularını kaydet",
        "Kullandığı ilaçların adlarını, beslenme düzenini ve fark ettiğin değişikliklerin ne zaman başladığını not al. Önceki raporları yanında taşı."
      ]
    ]
  },
  {
    "slug": "sahiplenmeye-hazirlik",
    "category": "Sahiplenme",
    "photo": "154346",
    "title": "Sahiplenmeden önce kendine soracağın sorular",
    "intro": "Bir hayvana yuva açma kararı günlük hayatını uzun yıllar etkiler.",
    "steps": [
      [
        "Zaman ayırabilecek misin?",
        "İş günlerini ve seyahatlerini düşün. Evde olmadığın zamanlarda bakım sorumluluğunu kimin paylaşacağını belirle."
      ],
      [
        "Bütçen hazır mı?",
        "Beslenme ve düzenli veteriner giderlerini hesapla. Beklenmeyen sağlık ihtiyaçları için de pay ayır."
      ],
      [
        "Evin uygun mu?",
        "Pencereleri ve balkonu güvenli hâle getir. Birlikte yaşadığın kişilerle sorumluluk paylaşımını baştan konuş."
      ]
    ]
  }
]
$content$::jsonb) with ordinality as data(item,ord);
