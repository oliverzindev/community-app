import "server-only";
import type { MarketplaceId, Product, SearchResponse, SortKey } from "@community/shared";
import { searchMarketplace } from "@/lib/server/providers";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { unstable_cache } from "next/cache";
import { queryToChinese, titlesToPt } from "@/lib/server/translate";
import { getRate } from "@/lib/server/exchange";
import { passaFiltro, type Filtro } from "@/lib/filtro";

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

/* ------------------------------------------------------------------------------------------
 * Pesquisa rápida e partilhada (Vercel Data Cache, igual para todas as instâncias):
 *  - tradução PT→ZH da pesquisa: guardada 30 dias;
 *  - cada página do Xianyu (marketplace + chinês + página + ordem): guardada 6 h, para todos;
 *  - títulos traduzidos de cada página: guardados 7 dias.
 * Um bloco (ex.: páginas 1–3) é pedido de uma vez, em paralelo. Se a tradução dos títulos
 * demorar, os produtos seguem já e o site pede os títulos depois (/api/titulos).
 * ------------------------------------------------------------------------------------------ */
const H6 = 6 * 3600, D7 = 7 * 86400, D30 = 30 * 86400;
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

async function zhFor(qPt: string): Promise<string> {
  const q = norm(qPt);
  try {
    return await unstable_cache(
      async () => {
        const zh = await queryToChinese(q);
        // só guarda traduções a sério (uma falha devolve o próprio texto)
        if (!zh || (zh.toLowerCase() === q && !/[\u3400-\u9fff]/.test(q))) throw new Error("sem tradução");
        return zh;
      },
      ["q-zh-v1", q],
      { revalidate: D30 }
    )();
  } catch {
    return queryToChinese(q);
  }
}

type PageResult = { items: Product[]; rawCount: number };
/** Uma página do fornecedor, partilhada por todos durante 6 h. `misses` conta as chamadas pagas. */
async function cachedPage(mk: MarketplaceId, q: string, page: number, sort: SortKey, misses: { n: number }): Promise<PageResult> {
  return unstable_cache(
    async () => {
      misses.n++;
      const items = await searchMarketplace(mk, { q, page, limit: 30, sort });
      return { items: [...items], rawCount: (items as { rawCount?: number }).rawCount ?? items.length };
    },
    ["page-v1", mk, q, String(page), sort],
    { revalidate: H6 }
  )();
}

/** Títulos ZH→PT de uma lista, guardados 7 dias (só quando a tradução correu bem). */
export async function cachedTitles(titles: string[]): Promise<Record<string, string>> {
  const list = [...new Set(titles.filter(Boolean))].slice(0, 90);
  if (!list.length) return {};
  try {
    return await unstable_cache(
      async () => {
        const map = await titlesToPt(list, list.length);
        if (Object.keys(map).length < list.length * 0.6) throw new Error("tradução incompleta");
        return map;
      },
      ["titles-v1", createHash("sha256").update(list.join("\u0001")).digest("hex")],
      { revalidate: D7 }
    )();
  } catch {
    return titlesToPt(list, list.length);
  }
}

const sleep = (ms: number) => new Promise<null>((r) => setTimeout(() => r(null), ms));

/**
 * Pede `count` páginas seguidas a partir de `from`, em paralelo, e junta-as.
 * Devolve também quantas chamadas foram mesmo pagas (as outras vieram da cache).
 */
export async function runSearchBlock(
  qPt: string,
  marketplace: MarketplaceId,
  sort: SortKey,
  from: number,
  count: number,
  fixedZh?: string,
  titleBudgetMs = 1500
): Promise<{ status: number; body: SearchResponse; paidCalls: number }> {
  const started = Date.now();
  const misses = { n: 0 };
  try {
    let qZh = fixedZh || (await zhFor(qPt));
    const pages = Array.from({ length: count }, (_, i) => from + i);
    let results = await Promise.all(pages.map((pg) => cachedPage(marketplace, qZh, pg, sort, misses)));
    // Marcas (macbook, iphone…) traduzem mal e dão 0: na 1.ª página tenta o termo original
    if (from === 1 && !fixedZh && results[0].items.length === 0 && qPt && norm(qPt) !== qZh.toLowerCase()) {
      qZh = norm(qPt);
      results = await Promise.all(pages.map((pg) => cachedPage(marketplace, qZh, pg, sort, misses)));
    }
    // junta as páginas por ordem; pára na primeira que diz "não há mais"
    const items: Product[] = [];
    const seen = new Set<string>();
    let lastPage = from - 1;
    let hasMore = true;
    for (let i = 0; i < results.length; i++) {
      for (const it of results[i].items) if (!seen.has(it.id)) (seen.add(it.id), items.push(it));
      lastPage = pages[i];
      if (!(results[i].rawCount >= 10 || results[i].items.length >= 10)) {
        hasMore = false;
        break;
      }
    }
    // títulos: espera no máximo titleBudgetMs; se não chegarem, o site pede-os depois
    const map = await Promise.race([cachedTitles(items.map((i) => i.title)).catch(() => null), sleep(titleBudgetMs)]);
    let pendingTitles = false;
    for (const it of items) {
      const pt = map?.[it.title];
      if (pt) it.titlePt = pt;
      else pendingTitles = true;
    }
    return {
      status: 200,
      paidCalls: misses.n,
      body: { ok: true, provider: marketplace, marketplace, query: qZh, qSig: signQuery(qPt, qZh), items, hasMore, lastPage, pendingTitles, cached: misses.n === 0, tookMs: Date.now() - started }
    };
  } catch (err: any) {
    const code = err?.code || "UNKNOWN";
    const status = code === "NO_TOKEN" ? 503 : code === "TIMEOUT" ? 504 : 502;
    return { status, paidCalls: misses.n, body: { ok: false, error: err?.message || "Erro na pesquisa.", code } };
  }
}

/* ------------------------------------------------------------------------------------------
 * Pesquisa COM filtros (preço, estado, lojas).
 * A API do Xianyu não filtra por preço nem por estado: devolve 10 produtos por página, e
 * filtrar só esses deixava a página com 0 ou 1 produto. Aqui o servidor vai buscando as
 * páginas seguintes (em paralelo, 3 de cada vez, todas em cache 6 h) até juntar `alvo`
 * produtos que passem, ou até ver `maxScan` páginas neste pedido. O site continua a partir
 * de `lastPage + 1` quando a pessoa desce.
 * ------------------------------------------------------------------------------------------ */
export async function runFilteredBlock(
  qPt: string,
  marketplace: MarketplaceId,
  sort: SortKey,
  from: number,
  filtro: Filtro,
  opts: { fixedZh?: string; maxPage: number; pro: boolean; alvo?: number; maxScan?: number; titleBudgetMs?: number }
): Promise<{ status: number; body: SearchResponse; paidCalls: number }> {
  const started = Date.now();
  const misses = { n: 0 };
  const alvo = opts.alvo ?? 10;
  const maxScan = opts.maxScan ?? 5;
  try {
    let qZh = opts.fixedZh || (await zhFor(qPt));
    const { rate } = await getRate().catch(() => ({ rate: null as number | null }));
    const items: Product[] = [];
    const seen = new Set<string>();
    let lastPage = from - 1;
    let hasMore = true;
    let scanned = 0;
    let pg = from;
    while (hasMore && pg <= opts.maxPage && scanned < maxScan && items.length < alvo) {
      const n = Math.min(3, opts.maxPage - pg + 1, maxScan - scanned);
      const pages = Array.from({ length: n }, (_, i) => pg + i);
      let results = await Promise.all(pages.map((p) => cachedPage(marketplace, qZh, p, sort, misses)));
      // Marcas (macbook, iphone…) traduzem mal e dão 0: na 1.ª página tenta o termo original
      if (pg === 1 && !opts.fixedZh && results[0].items.length === 0 && qPt && norm(qPt) !== qZh.toLowerCase()) {
        qZh = norm(qPt);
        results = await Promise.all(pages.map((p) => cachedPage(marketplace, qZh, p, sort, misses)));
      }
      for (let i = 0; i < results.length; i++) {
        scanned++;
        lastPage = pages[i];
        for (const it of results[i].items) {
          if (seen.has(it.id)) continue;
          seen.add(it.id);
          if (passaFiltro(it, filtro, rate, opts.pro)) items.push(it);
        }
        if (!(results[i].rawCount >= 10 || results[i].items.length >= 10)) {
          hasMore = false;
          break;
        }
      }
      pg = lastPage + 1;
    }
    // Pro: não passa da última página permitida (o Grátis fica com "há mais", para ver o convite do Pro)
    if (opts.pro && lastPage >= opts.maxPage) hasMore = false;
    const map = await Promise.race([cachedTitles(items.map((i) => i.title)).catch(() => null), sleep(opts.titleBudgetMs ?? 800)]);
    let pendingTitles = false;
    for (const it of items) {
      const pt = map?.[it.title];
      if (pt) it.titlePt = pt;
      else pendingTitles = true;
    }
    return {
      status: 200,
      paidCalls: misses.n,
      body: { ok: true, provider: marketplace, marketplace, query: qZh, qSig: signQuery(qPt, qZh), items, hasMore, lastPage, pendingTitles, cached: misses.n === 0, filtrado: true, scanned, tookMs: Date.now() - started }
    };
  } catch (err: any) {
    const code = err?.code || "UNKNOWN";
    const status = code === "NO_TOKEN" ? 503 : code === "TIMEOUT" ? 504 : 502;
    return { status, paidCalls: misses.n, body: { ok: false, error: err?.message || "Erro na pesquisa.", code } };
  }
}
