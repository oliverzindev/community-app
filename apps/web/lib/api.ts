import type { SearchRequest, SearchResponse, RateInfo, ProductDetailResponse } from "@community/shared";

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

export async function getProductDetail(id: string, signal?: AbortSignal): Promise<ProductDetailResponse> {
  try {
    const res = await fetch(`${API}/api/produto?id=${encodeURIComponent(id)}`, { signal });
    return (await res.json()) as ProductDetailResponse;
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    return { ok: false, error: "Não foi possível contactar a Community Rep.", code: "NETWORK" };
  }
}
