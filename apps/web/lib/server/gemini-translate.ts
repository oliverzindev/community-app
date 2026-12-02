import "server-only";
import { availableModels } from "@/lib/server/vision";

/**
 * Tradução com o Gemini (a mesma chave da pesquisa por foto). Um pedido traduz uma lista
 * inteira e devolve um array alinhado; null onde falhar. Nunca lança erro.
 */
const PROMPTS = {
  "pt-zh": `Traduz cada texto de português para chinês simplificado, como um comprador chinês escreveria na pesquisa do Xianyu (闲鱼): curto, sem pontuação final, marcas como aparecem nos anúncios chineses (ex.: "óculos ray ban" → "雷朋 眼镜", "ténis nike" → "耐克 运动鞋", "casaco the north face" → "北面 外套"). Mantém números, modelos e capacidades (ex.: "iPhone 15 256GB" → "iPhone15 256G").`,
  "zh-pt": `Traduz cada texto de chinês para português de Portugal, natural e fiel (títulos e descrições de anúncios de segunda mão). Mantém marcas, modelos e números; não acrescentes nada.`
} as const;

export async function geminiTranslate(texts: string[], dir: "pt-zh" | "zh-pt", timeoutMs = 9000): Promise<(string | null)[] | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key || texts.length === 0) return null;
  const models = (await availableModels(key)).filter((m) => /lite/.test(m)).concat(await availableModels(key)).slice(0, 2);
  const body = (thinking: boolean) =>
    JSON.stringify({
      contents: [{ role: "user", parts: [{ text: `${PROMPTS[dir]}\nResponde SÓ com um array JSON de ${texts.length} strings, pela mesma ordem.\n\n${JSON.stringify(texts)}` }] }],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0,
        maxOutputTokens: 8192,
        ...(thinking ? { thinkingConfig: { thinkingLevel: "low" } } : {})
      }
    });
  const started = Date.now();
  for (const model of [...new Set(models)]) {
    for (const thinking of [true, false]) {
      const left = timeoutMs - (Date.now() - started);
      if (left < 1500) return null;
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-goog-api-key": key },
          body: body(thinking),
          signal: AbortSignal.timeout(left)
        });
        if (res.status === 400 && thinking) continue; // modelo sem thinkingLevel: repete sem ele
        if (!res.ok) break; // tenta o próximo modelo
        const j: any = await res.json();
        const txt = (j?.candidates?.[0]?.content?.parts || []).map((p: any) => p?.text || "").join("");
        const arr = JSON.parse(txt);
        if (!Array.isArray(arr) || arr.length !== texts.length) break;
        return arr.map((s: unknown) => (typeof s === "string" && s.trim() ? s.trim() : null));
      } catch {
        break;
      }
    }
  }
  return null;
}
