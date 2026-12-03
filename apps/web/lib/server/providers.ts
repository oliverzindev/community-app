/*
 * Fornecedores de dados públicos (Apify) — SÓ corre no servidor (API routes).
 * O token nunca chega ao browser. Lógica alinhada com os testes unitários em backend/.
 */
import "server-only";
import type { Product, MarketplaceId } from "@community/shared";
import { joaConfigured, searchXianyuJoa } from "./justoneapi";

export function parsePrice(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  const m = String(raw).replace(/\s+/g, "").match(/(\d[\d.,]*)(万|w|W)?/);
  if (!m) return null;
  let s = m[1];
  if (/,\d{1,2}$/.test(s) && !s.includes(".")) s = s.replace(",", ".");
  else s = s.replace(/,/g, "");
  if ((s.match(/\./g) || []).length > 1) return null;
  let n = Number(s);
  if (!Number.isFinite(n)) return null;
  if (m[2]) n *= 10000;
  return n;
}

function firstHttps(...vals: unknown[]): string {
  for (const v of vals) {
    if (typeof v === "string" && v) {
      const u = v.startsWith("//") ? "https:" + v : v;
      if (/^https?:\/\//.test(u)) return u.replace(/^http:/, "https:");
    }
    if (Array.isArray(v)) {
      const f = firstHttps(...v);
      if (f) return f;
    }
  }
  return "";
}

function itemUrl(id: unknown, url: unknown): string {
  if (typeof url === "string" && /goofish\.com\/item/.test(url)) return url.split("&")[0];
  if (id) return `https://h5.m.goofish.com/item?id=${encodeURIComponent(String(id))}`; // sem login no telemóvel
  return "";
}

const SORTS: Record<string, Record<string, string>> = {
  khadinakbar: { relevance: "relevance", newest: "newest", price_asc: "priceAsc", price_desc: "priceDesc" },
  gantianca: { relevance: "", newest: "create", price_asc: "up_price", price_desc: "down_price" },
  unitbytes: { relevance: "relevance", newest: "newest", price_asc: "price_asc", price_desc: "price_desc" }
};

/** Extrai URLs de imagem de um array que pode conter strings ou objetos {url}. */
function imageUrls(...vals: unknown[]): string[] {
  for (const v of vals) {
    if (Array.isArray(v) && v.length) {
      const out = v
        .map((x) => firstHttps(typeof x === "string" ? x : (x as any)?.url ?? (x as any)?.imageUrl))
        .filter(Boolean);
      if (out.length) return out.slice(0, 8);
    }
  }
  return [];
}

interface ProviderReq {
  q: string;
  page: number;
  limit: number;
  sort: string;
  priceMin?: number;
  priceMax?: number;
}

const adapters = {
  gantianca: {
    slug: "gantianca~xianyu-goofish-search",
    buildInput(r: ProviderReq) {
      // O actor gantianca exige todos os campos como texto (string). Enviar pageNumber
      // como número faz a API do Apify responder 400 (validação de input).
      const input: Record<string, unknown> = { keyword: r.q, pageNumber: String(r.page) };
      if (SORTS.gantianca[r.sort]) input.sort_type = SORTS.gantianca[r.sort];
      if (Number.isFinite(r.priceMin) || Number.isFinite(r.priceMax)) {
        input.priceRange = `${Number.isFinite(r.priceMin) ? r.priceMin : ""},${Number.isFinite(r.priceMax) ? r.priceMax : ""}`;
      }
      return input;
    },
    normalize(rec: any): Product {
      const id = rec.itemId || rec.id;
      return {
        id: id ? String(id) : "",
        marketplace: "xianyu" as MarketplaceId,
        url: itemUrl(id, rec.itemUrl),
        title: String(rec.title || "").slice(0, 300),
        priceCny: parsePrice(rec.price),
        originalPriceCny: parsePrice(rec.originalPrice),
        image: firstHttps(rec.images, rec.image),
        images: Array.isArray(rec.images) ? rec.images.map((x: unknown) => firstHttps(x)).filter(Boolean).slice(0, 8) : [],
        sellerName: String(rec.sellerNick || "").slice(0, 120),
        sellerId: rec.sellerId ? String(rec.sellerId) : "",
        sellerCredit: rec.sellerCredit ? String(rec.sellerCredit) : "",
        location: String(rec.location || "")
      };
    }
  },
  khadinakbar: {
    slug: "khadinakbar~goofish-scraper",
    buildInput(r: ProviderReq) {
      const input: Record<string, unknown> = { searchQuery: r.q, maxResults: r.limit, fetchDetails: false };
      if (SORTS.khadinakbar[r.sort]) input.sortBy = SORTS.khadinakbar[r.sort];
      return input;
    },
    normalize(rec: any): Product {
      const seller = rec.seller || {};
      const id = rec.itemId || rec.id;
      return {
        id: id ? String(id) : "",
        marketplace: "xianyu" as MarketplaceId,
        url: itemUrl(id, rec.itemUrl),
        title: String(rec.title || "").slice(0, 300),
        priceCny: parsePrice(rec.price),
        image: firstHttps(rec.image, rec.images),
        images: Array.isArray(rec.images) ? rec.images.map((x: unknown) => firstHttps(x)).filter(Boolean).slice(0, 8) : [],
        sellerName: String(seller.nickname || "").slice(0, 120),
        sellerId: seller.userId ? String(seller.userId) : "",
        sellerCredit: seller.zhimaCredit ? String(seller.zhimaCredit) : "",
        location: [rec.city, rec.province].filter(Boolean).join(", ")
      };
    }
  },
  unitbytes: {
    slug: "unitbytes~goofish-xianyu-search-scraper",
    buildInput(r: ProviderReq) {
      // Já traduzimos a pesquisa para chinês antes de chegar aqui, por isso
      // deixamos translateKeywords desligado. detailLevel "summary" basta para
      // os cartões (título, preço, foto, cidade, vendedor) e é mais barato/rápido.
      const input: Record<string, unknown> = {
        keyword: r.q,
        maxItems: r.limit,
        detailLevel: "summary",
        translateKeywords: false
      };
      if (SORTS.unitbytes[r.sort]) input.sortBy = SORTS.unitbytes[r.sort];
      if (Number.isFinite(r.priceMin)) input.priceMin = r.priceMin;
      if (Number.isFinite(r.priceMax)) input.priceMax = r.priceMax;
      return input;
    },
    normalize(rec: any): Product {
      const seller = rec.seller || {};
      const id = rec.itemId || rec.id;
      const imgs = imageUrls(rec.imageUrls, rec.images);
      return {
        id: id ? String(id) : "",
        marketplace: "xianyu" as MarketplaceId,
        url: itemUrl(id, rec.url),
        title: String(rec.title || "").slice(0, 300),
        priceCny: parsePrice(rec.price ?? rec.priceText),
        originalPriceCny: parsePrice(rec.originalPrice),
        image: firstHttps(rec.pictureUrl, rec.imageUrl) || imgs[0] || "",
        images: imgs,
        sellerName: String(seller.name || rec.displayName || rec.sellerNick || "").slice(0, 120),
        sellerId: seller.id || rec.sellerId ? String(seller.id || rec.sellerId) : "",
        sellerCredit: String(seller.zhimaCredit || seller.creditRating || rec.sellerCredit || "").slice(0, 60),
        location: String(rec.city || rec.itemCity || "")
      };
    }
  },
  taobao: {
    slug: "memo23~taobao-scraper",
    buildInput(r: ProviderReq) {
      // memo23 aceita inglês e chinês (translateKeywords) e não precisa de proxy.
      // scrapeDetails:false mantém só os campos de pesquisa (mais rápido).
      const input: Record<string, unknown> = {
        searchQueries: [r.q],
        maxProductsPerKeyword: r.limit,
        maxItems: r.limit,
        scrapeDetails: false,
        includeReviews: false,
        includeVariants: false,
        translateKeywords: true,
        proxy: { useApifyProxy: false }
      };
      return input;
    },
    normalize(rec: any): Product {
      const shop = rec.shop || {};
      const urlStr = typeof rec.url === "string" ? rec.url : "";
      const m = urlStr.match(/[?&]id=(\d+)/) || urlStr.match(/\/(\d{6,})\.htm/);
      const id = (m && m[1]) || rec.itemId || rec.id;
      const img = firstHttps(rec.imageUrl);
      return {
        id: id ? String(id) : "",
        marketplace: "taobao" as MarketplaceId,
        url: urlStr || (id ? `https://item.taobao.com/item.htm?id=${encodeURIComponent(String(id))}` : ""),
        title: String(rec.title || "").slice(0, 300),
        priceCny: parsePrice(rec.price),
        originalPriceCny: parsePrice(rec.originalPrice),
        image: img,
        images: img ? [img] : [],
        sellerName: String(shop.shopName || rec.shopName || "").slice(0, 120),
        sellerId: shop.shopId ? String(shop.shopId) : "",
        sellerCredit: String(shop.creditLevel || "").slice(0, 60),
        location: String(rec.location || "")
      };
    }
  }
} as const;

export type ProviderName = keyof typeof adapters;

export async function apifyRun(slug: string, input: unknown, token: string, timeoutMs = 45000): Promise<any[]> {
  const url = `https://api.apify.com/v2/acts/${slug}/run-sync-get-dataset-items?token=${encodeURIComponent(token)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input), signal: controller.signal });
  } catch (e) {
    const err = new Error((e as Error).name === "AbortError" ? "O fornecedor demorou demasiado a responder." : "Falha de rede ao contactar o fornecedor.");
    (err as any).code = (e as Error).name === "AbortError" ? "TIMEOUT" : "NETWORK";
    throw err;
  } finally {
    clearTimeout(timer);
  }
  const text = await res.text();
  if (res.status === 401 || res.status === 403) { const e = new Error("Token do fornecedor inválido ou sem créditos."); (e as any).code = "AUTH"; throw e; }
  if (res.status === 402) { const e = new Error("Sem créditos no fornecedor de pesquisa."); (e as any).code = "QUOTA"; throw e; }
  if (!res.ok) { const e = new Error(`Fornecedor respondeu ${res.status}.`); (e as any).code = "PROVIDER"; throw e; }
  try {
    const data = JSON.parse(text);
    return Array.isArray(data) ? data : data.items || [];
  } catch { const e = new Error("Resposta do fornecedor ilegível."); (e as any).code = "PROVIDER"; throw e; }
}

export function providerConfigured(): boolean {
  return Boolean(process.env.APIFY_TOKEN) || joaConfigured();
}

/** Pesquisa num marketplace. Xianyu usa o JustOneAPI (rápido, sem login) quando
 *  há JUSTONEAPI_TOKEN; Taobao continua no Apify. FORCE_APIFY=1 força o Apify. */
export async function searchMarketplace(marketplace: MarketplaceId, req: ProviderReq): Promise<Product[] & { rawCount?: number }> {
  // Xianyu via JustOneAPI (predefinição quando o token existe)
  if (marketplace !== "taobao" && joaConfigured() && process.env.FORCE_APIFY !== "1") {
    return searchXianyuJoa(req);
  }

  const token = process.env.APIFY_TOKEN;
  if (!token) { const e = new Error("A pesquisa ainda não está ligada (falta a chave APIFY_TOKEN no servidor)."); (e as any).code = "NO_TOKEN"; throw e; }
  let adapter: (typeof adapters)[keyof typeof adapters];
  if (marketplace === "taobao") {
    adapter = adapters.taobao;
  } else {
    // Xianyu (predefinição): fornecedor escolhido por SEARCH_PROVIDER, senão unitbytes.
    const providerName = (process.env.SEARCH_PROVIDER as ProviderName) in adapters ? (process.env.SEARCH_PROVIDER as ProviderName) : "unitbytes";
    adapter = adapters[providerName];
  }
  const raw = await apifyRun(adapter.slug, adapter.buildInput(req), token);
  const items: Product[] = [];
  const seen = new Set<string>();
  for (const rec of raw) {
    const it = adapter.normalize(rec);
    if (!it.id || seen.has(it.id)) continue;
    seen.add(it.id);
    items.push(it);
    if (items.length >= req.limit) break;
  }
  return items;
}

/** Compat: pesquisa no Xianyu. */
export async function searchXianyu(req: ProviderReq): Promise<Product[]> {
  return searchMarketplace("xianyu" as MarketplaceId, req);
}
