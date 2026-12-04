import type { Product, SearchRequest, SearchResponse, RateInfo } from "@community/shared";

/**
 * Cliente da API Community Rep.
 * O endereço vem de NEXT_PUBLIC_API_URL. Nunca contém chaves — essas ficam no backend.
 */
// Vazio = mesma origem (as API routes /api/* deste site). Ou um backend externo, se definido.
const API = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "");

export function apiConfigured(): boolean {
  return true;
}

export async function searchProducts(req: SearchRequest, signal?: AbortSignal): Promise<SearchResponse> {
  try {
    const res = await fetch(`${API}/api/search`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(req),
      signal
    });
    const data = (await res.json()) as SearchResponse;
    return data;
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    return { ok: false, error: "Não foi possível contactar a Community Rep.", code: "NETWORK" };
  }
}

export async function getRate(): Promise<RateInfo> {
  // API vazia = mesma origem: a rota /api/rate deste site responde. (Antes havia
  // aqui um `if (!API) return null` que desligava a conversão para euros.)
  try {
    const res = await fetch(`${API}/api/rate`);
    const d = await res.json();
    return { rate: d.rate ?? null, date: d.date ?? null, source: d.source ?? null };
  } catch {
    return { rate: null };
  }
}

/** Feed "Para ti": uma página de produtos do Xianyu para um termo (resposta em cache na CDN). */
export async function getFeed(q: string, page = 1): Promise<SearchResponse> {
  try {
    const res = await fetch(`${API}/api/feed?q=${encodeURIComponent(q.trim().toLowerCase())}&page=${page}`);
    return (await res.json()) as SearchResponse;
  } catch {
    return { ok: false, error: "Sem ligação.", code: "NETWORK" };
  }
}

/** Feed do dia (o mesmo para todos durante o dia; abre logo porque fica em cache). */
export async function getFeedDia(): Promise<{ ok: boolean; terms: [string, string][]; items: Product[] }> {
  try {
    const res = await fetch(`${API}/api/feed/dia`);
    return await res.json();
  } catch {
    return { ok: false, terms: [], items: [] };
  }
}
