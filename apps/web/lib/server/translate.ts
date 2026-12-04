/*
 * Tradução no servidor: DeepL (se houver DEEPL_KEY) → Gemini (GEMINI_API_KEY, a da pesquisa por foto)
 * → MyMemory (grátis, quota diária pequena; só como último recurso).
 * Cache em memória por instância. Nunca expõe chaves ao browser.
 */
import "server-only";
import { geminiTranslate } from "@/lib/server/gemini-translate";

const cache = new Map<string, string>();
const CJK = /[㐀-鿿]/;

async function deepl(texts: string[], dir: "pt-zh" | "zh-pt", key: string): Promise<string[]> {
  const host = key.trim().endsWith(":fx") ? "https://api-free.deepl.com" : "https://api.deepl.com";
  const [source, target] = dir === "pt-zh" ? ["PT", "ZH"] : ["ZH", "PT-PT"];
  const res = await fetch(`${host}/v2/translate`, {
    method: "POST",
    headers: { Authorization: `DeepL-Auth-Key ${key.trim()}`, "content-type": "application/json" },
    body: JSON.stringify({ text: texts, source_lang: source, target_lang: target })
  });
  if (!res.ok) throw new Error(`DeepL ${res.status}`);
  const data = await res.json();
  return (data.translations || []).map((t: any) => t.text);
}

async function myMemoryOne(text: string, dir: "pt-zh" | "zh-pt"): Promise<string | null> {
  const [source, target] = dir === "pt-zh" ? ["pt-PT", "zh-CN"] : ["zh-CN", "pt-PT"];
  const params = new URLSearchParams({ q: text.slice(0, 450), langpair: `${source}|${target}` });
  // com email o limite diário é por email (50 000 caracteres) e não pelo IP partilhado da Vercel
  params.set("de", process.env.MYMEMORY_EMAIL || "communityreppt@gmail.com");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`https://api.mymemory.translated.net/get?${params}`, { signal: controller.signal });
    const data = await res.json();
    const tr = data?.responseData?.translatedText;
    if (data?.responseStatus === 200 && typeof tr === "string" && !/MYMEMORY WARNING/i.test(tr)) return tr;
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function translateBatch(texts: string[], dir: "pt-zh" | "zh-pt"): Promise<(string | null)[]> {
  const key = process.env.DEEPL_KEY;
  if (key) {
    try {
      return await deepl(texts, dir, key);
    } catch {
      /* cai para o MyMemory */
    }
  }
  // Gemini só se for pedido (GEMINI_TRADUCAO=1): no plano grátis os ~500 pedidos por dia ficam para a IA do Pro
  if (process.env.GEMINI_TRADUCAO === "1") {
    const g = await geminiTranslate(texts, dir);
    if (g && g.some(Boolean)) return g;
  }
  // MyMemory: paralelo com limite de concorrência (~6 pedidos ao mesmo tempo)
  const out: (string | null)[] = new Array(texts.length);
  const CONCURRENCY = 6;
  let next = 0;
  async function worker() {
    while (next < texts.length) {
      const idx = next++;
      out[idx] = await myMemoryOne(texts[idx], dir);
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, texts.length) }, worker));
  return out;
}

/** Traduz a pesquisa PT→ZH. Se já estiver em chinês, devolve tal como está. */
export async function queryToChinese(q: string): Promise<string> {
  const text = q.trim();
  if (CJK.test(text)) return text;
  const ck = `q:${text}`;
  if (cache.has(ck)) return cache.get(ck)!;
  const [r] = await translateBatch([text], "pt-zh");
  const zh = (r || text).trim().replace(/[。.]$/, "");
  // só guarda traduções a sério: uma falha não pode ficar presa na cache
  if (r && zh.toLowerCase() !== text.toLowerCase()) cache.set(ck, zh);
  return zh;
}

/** Traduz títulos ZH→PT (best-effort, com cache). Devolve mapa original→PT. */
export async function titlesToPt(titles: string[], max = 30): Promise<Record<string, string>> {
  const uniq = [...new Set(titles.filter(Boolean))].slice(0, max);
  const result: Record<string, string> = {};
  const todo: string[] = [];
  for (const t of uniq) {
    const ck = `t:${t}`;
    if (cache.has(ck)) result[t] = cache.get(ck)!;
    else todo.push(t);
  }
  if (todo.length) {
    const out = await translateBatch(todo, "zh-pt");
    todo.forEach((t, i) => {
      if (out[i]) {
        result[t] = out[i]!;
        cache.set(`t:${t}`, out[i]!);
      }
    });
  }
  return result;
}

/**
 * Traduz textos livres ZH→PT (descrições, especificações). Textos longos são
 * partidos por parágrafos em pedaços ≤ 420 caracteres (limite do MyMemory).
 * Devolve um array alinhado com a entrada; null quando a tradução falha.
 */
export async function textsToPt(texts: string[]): Promise<(string | null)[]> {
  const pieces: string[] = [];
  const plan: number[][] = texts.map((t) => {
    if (!t || !CJK.test(t)) return [];
    const chunks: string[] = [];
    let cur = "";
    for (const line of t.split(/\n/)) {
      const l = line.trim();
      if (!l) continue;
      for (let i = 0; i < l.length; i += 420) {
        const part = l.slice(i, i + 420);
        if ((cur + "\n" + part).length > 420 && cur) {
          chunks.push(cur);
          cur = part;
        } else cur = cur ? cur + "\n" + part : part;
      }
    }
    if (cur) chunks.push(cur);
    return chunks.map((c) => pieces.push(c) - 1);
  });
  const todo = [...new Set(pieces.filter((p) => !cache.has(`x:${p}`)))];
  if (todo.length) {
    const out = await translateBatch(todo, "zh-pt");
    todo.forEach((p, i) => out[i] && cache.set(`x:${p}`, out[i]!));
  }
  return texts.map((t, i) => {
    if (!t) return null;
    if (!CJK.test(t)) return t;
    const parts = plan[i].map((idx) => cache.get(`x:${pieces[idx]}`));
    return parts.length && parts.every(Boolean) ? parts.join("\n\n") : null;
  });
}
