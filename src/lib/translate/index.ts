import { mockTranslateToArabic } from "./mock";

/** Mock translation is on when forced, or when no engine key is configured. */
export const isMockTranslate =
  process.env.USE_MOCK_TRANSLATE === "1" || !process.env.TRANSLATE_API_KEY;

/**
 * Translate each string to Arabic. Mock mode returns deterministic placeholder
 * text (see mock.ts). The real branch is an intentionally-unimplemented stub —
 * wire a translation engine (DeepL / Google / Azure, or an LLM) here later.
 */
export async function translateToArabic(texts: string[]): Promise<string[]> {
  if (isMockTranslate) return mockTranslateToArabic(texts);
  return realTranslateToArabic(texts);
}

// TODO(real translate): wire a translation engine. POST `texts` to a
// TRANSLATE_API_KEY-authenticated endpoint and return Arabic strings in the
// same order and length. Do NOT add an AI SDK without explicit approval.
async function realTranslateToArabic(_texts: string[]): Promise<string[]> {
  throw new Error(
    "Real translation is not configured. Set USE_MOCK_TRANSLATE=1 or implement realTranslateToArabic.",
  );
}
