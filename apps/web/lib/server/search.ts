import "server-only";
import type { MarketplaceId, SearchResponse, SortKey } from "@community/shared";
import { searchMarketplace } from "@/lib/server/providers";
import { createHmac, timingSafeEqual } from "node:crypto";
import { queryToChinese, titlesToPt } from "@/lib/server/translate";

/** Assina (pt, zh) para que as páginas seguintes usem exatamente a mesma pesquisa em chinês sem a poder trocar. */
function sigKey() {
  return `cr-q|${process.env.JUSTONEAPI_TOKEN || process.env.GEMINI_API_KEY || "dev"}`;
}
export function signQuery(qPt: string, qZh: string): string {
  return createHmac("sha256", sigKey()).update(`${qPt}\u0000${qZh}`).digest("base64url").slice(0, 32);
}
export function verifyQuery(qPt: string, qZh: string, sig: string): boolean {
  const a = Buffer.from(signQuery(qPt, qZh));
  const b = Buffer.from(String(sig || ""));
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Pesquisa partilhada pela rota POST /api/search (pesquisa do utilizador) e pela GET /api/feed
 * (feed "Para ti", que fica em cache na CDN). Traduz PT→ZH, pesquisa e traduz os títulos.
 */
export async function runSearch(
  qPt: string,
  marketplace: MarketplaceId,
  sort: SortKey,
  page: number,
  fixedZh?: string
): Promise<{ status: number; body: SearchResponse }> {
  const started = Date.now();
  try {
    const qZh = fixedZh || (await queryToChinese(qPt));
    let items = await searchMarketplace(marketplace, { q: qZh, page, limit: 30, sort });
    // Marcas (macbook, iphone…) traduzem mal (ex.: "macbook"→"Mac Pro") e dão 0.
    // Se o termo traduzido não encontra nada, tenta o termo original.
    if (items.length === 0 && qPt && qPt.toLowerCase() !== qZh.toLowerCase()) {
      items = await searchMarketplace(marketplace, { q: qPt, page, limit: 30, sort });
    }
    // Tradução dos títulos ZH→PT (best-effort)
    const map = await titlesToPt(items.map((i) => i.title));
    for (const it of items) it.titlePt = map[it.title] || it.title;
    const raw = (items as { rawCount?: number }).rawCount ?? items.length;
    return {
      status: 200,
      body: { ok: true, provider: marketplace, marketplace, query: qZh, qSig: signQuery(qPt, qZh), items, hasMore: raw >= 10 || items.length >= 10, tookMs: Date.now() - started }
    };
  } catch (err: any) {
    const code = err?.code || "UNKNOWN";
    const status = code === "NO_TOKEN" ? 503 : code === "TIMEOUT" ? 504 : 502;
    return { status, body: { ok: false, error: err?.message || "Erro na pesquisa.", code } };
  }
}
