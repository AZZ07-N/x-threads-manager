// Deterministic, offline placeholder "translation" used until a real engine is
// wired in. The output is visibly NOT real Arabic — every line is tagged
// [ترجمة] — so a placeholder draft can never be mistaken for finished content.

// A small Arabic vocabulary pool. Each English word maps to one entry via a
// stable hash, so the same word always yields the same Arabic word.
const VOCAB = [
  "الذكاء", "الاصطناعي", "التقنية", "المستقبل", "البيانات", "التطوير",
  "الابتكار", "الرقمي", "الأنظمة", "التعلم", "الشبكة", "المجتمع",
  "السياسة", "الاقتصاد", "العالم", "المعلومات", "القيادة", "الأمن",
  "التحول", "الإدارة", "الحلول", "التحليل", "الهوية", "الاستثمار",
  "النمو", "الإبداع", "الوصول", "الفرصة", "التوازن", "القيمة",
  "الموارد", "التواصل", "الطاقة", "العملية", "المنصة", "التطبيق",
  "البنية", "الخدمة", "التحديث", "الإنجاز", "الرؤية", "الاستراتيجية",
  "التنفيذ", "المعرفة", "القدرة", "الأداء", "الجودة", "الكفاءة",
  "الثقة", "الشفافية",
];

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * Produce deterministic placeholder Arabic for each input string. Splits on
 * whitespace, maps each word into VOCAB by hash (preserving word count), and
 * prefixes the result with the [ترجمة] tag. Pure and synchronous.
 */
export function mockTranslateToArabic(texts: string[]): string[] {
  return texts.map((text) => {
    const words = text.split(/\s+/).filter(Boolean);
    const translated = words.map((w) => VOCAB[hash(w) % VOCAB.length]).join(" ");
    return `[ترجمة] ${translated}`.trim();
  });
}
