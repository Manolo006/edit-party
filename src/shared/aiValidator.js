import { QUALITY_TIERS } from './categories.js';
import { normalizeText } from './validator.js';

export async function validateWithGemini({ rawInput, categoryTitle, categoryHint, apiKey }) {
  const envKey =
    typeof process !== 'undefined' && process.env ? process.env.GEMINI_API_KEY : '';
  const key = apiKey || envKey;
  if (!key) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2200);

  try {
    const prompt = `Sei il giudice di un party game italiano stile Krillion.
Categoria: "${categoryTitle}" (${categoryHint || ''})
Risposta scritta dal giocatore: "${rawInput}"

Stabilisci se la risposta appartiene davvero alla categoria (accetta abbreviazioni famose, sigle o lievi errori di battitura ed espandila al nome corretto e pulito in italiano/originale).
Valuta anche la rarità da 1 a 4:
1 = comunissima/ovvia
2 = conosciuta
3 = ricercata/rara
4 = chicca rarissima ("WOW" per veri intenditori, ma 100% reale e verificabile)

Rispondi SOLO con JSON puro:
{"valid": boolean, "canonical": "Nome Corretto", "tier": 1|2|3|4}`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: 'application/json',
          },
        }),
      }
    );

    clearTimeout(timeout);
    if (!res.ok) return null;

    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;

    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed.valid !== 'boolean') return null;
    if (!parsed.valid) return { valid: false };

    const tier = Math.min(4, Math.max(1, Number(parsed.tier) || 2));
    const canonical = String(parsed.canonical || rawInput).trim();
    return {
      valid: true,
      entry: {
        id: normalizeText(canonical),
        canonical,
        tier,
        quality: QUALITY_TIERS[tier],
      },
    };
  } catch {
    clearTimeout(timeout);
    return null;
  }
}
