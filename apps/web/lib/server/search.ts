import "server-only";
import type { MarketplaceId, SearchResponse, SortKey } from "@community/shared";
import { searchMarketplace } from "@/lib/server/providers";
import { queryToChinese, titlesToPt } from "@/lib/server/translate";

/**
 * Pesquisa partilhada pela rota POST /api/search (pesquisa do utilizador) e pela GET /api/feed
 * (feed "Para ti", que fica em cache na CDN). Traduz PT→ZH, pesquisa e traduz os títulos.
 */
export async function runSearch(qPt: string, marketplace: MarketplaceId, sort: SortKey, page: number): Promise<{ status: number; body: SearchResponse }> {
  const started = Date.now();
  try {
    const qZh = await queryToChinese(qPt);
    let items = await searchMarketplace(marketplace, { q: qZh, page, limit: 30, sort });
    // Marcas (macbook, iphone…) traduzem mal (ex.: "macbook"→"Mac Pro") e dão 0.
    // Se o termo traduzido não encontra nada, tenta o termo original.
    if (items.length === 0 && qPt && qPt.toLowerCase() !== qZh.toLowerCase()) {
      items = await searchMarketplace(marketplace, { q: qPt, page, limit: 30, sort });
    }
    // Tradução dos títulos ZH→PT (best-effort)
    const map = await titlesToPt(items.map((i) => i.title));
    for (const it of items) it.titlePt = map[it.title] || it.title;
    return { status: 200, body: { ok: true, provider: marketplace, marketplace, query: qZh, items, tookMs: Date.now() - started } };
  } catch (err: any) {
    const code = err?.code || "UNKNOWN";
    const status = code === "NO_TOKEN" ? 503 : code === "TIMEOUT" ? 504 : 502;
    return { status, body: { ok: false, error: err?.message || "Erro na pesquisa.", code } };
  }
}
