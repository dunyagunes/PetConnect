const descriptions: Record<string, string> = {
  "145077": "Çimenlerde birbirine sarılmış kedi ve köpek",
  "151488": "Ahşap kutudan bakan siyah beyaz kedi",
  "154346": "Kameraya bakan kahverengi ve beyaz köpek",
  "154819": "Toprak yolda yan yana koşan iki köpek",
  "155205": "Ağzında çiçek taşıyan golden retriever",
  "157386": "Yukarıya bakan uzun tüylü sarman kedi",
  "158511": "Çimenlerin arasında beyaz bir tavşan",
  "162800": "Pencere kenarında kedisini seven bir kadın",
};
export const guideAlt = (id: string) => descriptions[id] ?? "";
