/*
 * JustOneAPI — pesquisa e detalhe do Xianyu SEM login (API hospedada).
 * SÓ corre no servidor: o token (JUSTONEAPI_TOKEN) nunca chega ao browser.
 *
 * Endpoints:
 *   GET /api/xianyu/search-item-list/v1  (token, keyword, page?, sort?)
 *   GET /api/xianyu/get-item-detail/v1   (token, itemId)
 *
 * O formato interno de `data` não é documentado publicamente — por isso há
 * aqui fetchers "raw" (usados por uma rota de inspeção temporária) e, depois
 * de confirmado o formato, os normalizadores para o nosso tipo Product.
 */
import "server-only";
import type { Product, MarketplaceId } from "@community/shared";

const BASE = process.env.JUSTONEAPI_BASE || "https://api.justoneapi.com";

function toPrice(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  const m = String(raw).replace(/\s+/g, "").match(/\d[\d.]*/);
  if (!m) return null;
  const n = Number(m[0].replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

function https(u: unknown): string {
  const s = typeof u === "string" ? u : "";
  if (!s) return "";
  return (s.startsWith("//") ? "https:" + s : s).replace(/^http:/, "https:");
}

export function joaConfigured(): boolean {
  return Boolean(process.env.JUSTONEAPI_TOKEN);
}

async function joaGet(path: string, params: Record<string, string>, timeoutMs = 25000): Promise<any> {
  const token = process.env.JUSTONEAPI_TOKEN;
  if (!token) { const e = new Error("Falta JUSTONEAPI_TOKEN no servidor."); (e as any).code = "NO_TOKEN"; throw e; }
  const qs = new URLSearchParams({ token, ...params }).toString();
  const url = `${BASE}${path}?${qs}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(url, { method: "GET", signal: controller.signal });
  } catch (e) {
    const err = new Error((e as Error).name === "AbortError" ? "O JustOneAPI demorou demasiado a responder." : "Falha de rede ao contactar o JustOneAPI.");
    (err as any).code = (e as Error).name === "AbortError" ? "TIMEOUT" : "NETWORK";
    throw err;
  } finally {
    clearTimeout(timer);
  }
  const text = await res.text();
  if (res.status === 401 || res.status === 403) { const e = new Error("Token JustOneAPI inválido."); (e as any).code = "AUTH"; throw e; }
  if (res.status === 402 || res.status === 429) { const e = new Error("Sem créditos/limite no JustOneAPI."); (e as any).code = "QUOTA"; throw e; }
  if (!res.ok) { const e = new Error(`JustOneAPI respondeu ${res.status}.`); (e as any).code = "PROVIDER"; throw e; }
  let json: any;
  try { json = JSON.parse(text); }
  catch { const e = new Error("Resposta do JustOneAPI ilegível."); (e as any).code = "PROVIDER"; throw e; }
  // O JustOneAPI devolve HTTP 200 mesmo em erro (sem créditos, limite…), com
  // code != 0. Sem isto, um erro de crédito aparecia como "sem resultados".
  if (json && typeof json.code !== "undefined" && json.code !== 0) {
    const msg = String(json.message || "").toLowerCase();
    const quota = /quota|credit|balance|insufficient|not enough|余额|次数|free|trial|限额|欠费/.test(msg) || json.code === 1001 || json.code === 2001;
    const e = new Error(quota ? "Sem créditos no JustOneAPI. Carrega saldo no painel." : (json.message || `JustOneAPI code ${json.code}`));
    (e as any).code = quota ? "QUOTA" : "PROVIDER";
    throw e;
  }
  return json;
}

/** RAW — pesquisa. Devolve o JSON tal como vem (para inspeção/normalização). */
export function searchRaw(keyword: string, page = 1, sort = ""): Promise<any> {
  const p: Record<string, string> = { keyword, page: String(page) };
  if (sort) p.sort = sort;
  return joaGet("/api/xianyu/search-item-list/v1", p);
}

/** RAW — detalhe de um anúncio. */
export function detailRaw(itemId: string): Promise<any> {
  return joaGet("/api/xianyu/get-item-detail/v1", { itemId });
}

interface SearchReq { q: string; page: number; limit: number; sort: string; }

/** Valores de ordenação aceites pela JustOneAPI (confirmados contra a API real). */
const JOA_SORT: Record<string, string> = {
  relevance: "",
  newest: "newest",
  price_asc: "price_asc",
  price_desc: "price_desc"
};

/** Estado oficial do Xianyu (etiqueta 36) → PT. */
const CONDITION_PT: Record<string, string> = {
  全新: "Novo",
  全新未拆: "Novo, selado",
  全新未拆封: "Novo, selado",
  全新仅拆封: "Novo, só aberto",
  屏幕破损或外壳破碎: "Ecrã ou carcaça partidos",
  有维修: "Já reparado",
  功能异常: "Com avarias",
  几乎全新: "Quase novo",
  细微使用痕迹: "Marcas de uso ligeiras",
  轻微使用痕迹: "Marcas de uso ligeiras",
  明显使用痕迹: "Marcas de uso visíveis",
  细微磕碰划痕: "Pequenos riscos",
  少量磕碰划痕: "Alguns riscos",
  明显磕碰划痕: "Riscos visíveis",
  重度使用痕迹: "Muito usado"
};

type TagFields =
  | "condition" | "conditionPt" | "conditionKind" | "inspection" | "freeShipping"
  | "trustedSeller" | "allPositive" | "wants" | "priceDropCny" | "ship48h" | "returns7d" | "returnIfNotAsDescribed";

const num = (s: string) => {
  const m = s.replace(/[,，]/g, "").match(/(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : undefined;
};

/**
 * Lê as etiquetas fishTags de um resultado. labelId: 36 estado · 1182 inspeção (验货宝) · 2061 portes grátis ·
 * 919 卖家信用极好 · 750 百分百好评 · 9 N人想要 · 1181 已降X元 · 1076 48小时发货 · 662 七天无理由退货 · 664 描述不符包邮退.
 * Também reconhece pelo texto, caso o labelId mude.
 */
function readTags(ex: any): Pick<Product, TagFields> {
  const tags: { id: string; text: string }[] = [];
  for (const region of Object.values<any>(ex?.fishTags || {})) {
    for (const t of region?.tagList || []) tags.push({ id: String(t?.data?.labelId ?? ""), text: String(t?.data?.content ?? "") });
  }
  const cond = tags.find((t) => t.id === "36" && t.text)?.text;
  return {
    condition: cond,
    // estado desconhecido: mostra "Novo"/"Usado" (o original fica no tooltip do selo)
    conditionPt: cond ? CONDITION_PT[cond] || (/^全新/.test(cond) ? "Novo" : "Usado") : undefined,
    conditionKind: cond ? (/^全新/.test(cond) ? "novo" : "usado") : undefined,
    inspection: tags.some((t) => t.id === "1182" || t.text === "验货宝"),
    freeShipping: tags.some((t) => t.id === "2061" || t.text === "包邮"),
    trustedSeller: tags.some((t) => t.id === "919" || /信用极好|信用优秀/.test(t.text)),
    allPositive: tags.some((t) => t.id === "750" || t.text === "百分百好评"),
    wants: num(tags.find((t) => t.id === "9" || /人想要/.test(t.text))?.text || String(ex?.want || "")),
    priceDropCny: num(tags.find((t) => t.id === "1181" || /^已降/.test(t.text))?.text || ""),
    ship48h: tags.some((t) => t.id === "1076" || /48小时发货/.test(t.text)),
    returns7d: tags.some((t) => t.id === "662" || /七天无理由/.test(t.text)),
    returnIfNotAsDescribed: tags.some((t) => t.id === "664" || /描述不符/.test(t.text))
  };
}

/** Cartão do vendedor no resultado: "154条评价", "好评率98%", loja (鱼小铺) e avatar. */
function readSeller(ex: any): Pick<Product, "sellerAvatar" | "sellerReviews" | "sellerPositiveRate" | "sellerIsShop" | "sellerLabels"> {
  const texts: string[] = (ex?.userFishShopLabel?.tagList || []).map((t: any) => String(t?.data?.content || ""));
  const reviews = num(texts.find((t) => /条评价/.test(t)) || "");
  const rate = num(texts.find((t) => /好评率/.test(t)) || "");
  return {
    sellerAvatar: https(ex?.userAvatarUrl) || undefined,
    sellerReviews: reviews,
    // sem avaliações o Xianyu mostra "好评率0%": aí não há taxa, não é 0% de positivas
    sellerPositiveRate: rate != null && rate <= 100 && (reviews ?? 0) > 0 ? rate : undefined,
    sellerIsShop: String(ex?.userIsUseFishShopCard) === "true",
    sellerLabels: texts.filter(Boolean).slice(0, 6)
  };
}

/** Extrai imagem principal + lista a partir de um item da pesquisa. */
function pickImages(dp: any, ex: any): { image: string; images: string[] } {
  let images: string[] = [];
  try {
    const arr = JSON.parse(dp?.imageInfos || "[]");
    if (Array.isArray(arr)) images = arr.map((x: any) => https(x?.majorUrl || x?.url)).filter(Boolean);
  } catch { /* ignore */ }
  const first = https(ex?.dislikeFeedback?.itemPicUrl) || https(ex?.picUrl) || images[0] || "";
  if (first && !images.includes(first)) images.unshift(first);
  return { image: first, images: images.slice(0, 8) };
}

/** Texto de um richTitle (lista de blocos Image/Text) do goofish. */
function richTitleText(rt: any): string {
  if (!Array.isArray(rt)) return "";
  return rt.filter((b: any) => b?.type === "Text").map((b: any) => String(b?.data?.text || "")).join(" ").trim();
}

/** Normaliza a resposta de pesquisa do JustOneAPI (formato goofish pc.search) → Product[]. */
export function normalizeSearch(resp: any): Product[] {
  const g = resp?.data; // dados do goofish dentro de {code,data,message}
  const rl: any[] = Array.isArray(g?.resultList) ? g.resultList : [];
  const out: Product[] = [];
  const seen = new Set<string>();
  for (const node of rl) {
    const main = node?.data?.item?.main;
    if (!main) continue; // ignora anúncios/cartões não-produto
    const ex = main.exContent || {};
    const dp = ex.detailParams || {};
    const cp = (main.clickParam && main.clickParam.args) || {};
    const id = String(dp.itemId || ex.itemId || cp.id || "");
    if (!id || seen.has(id)) continue;
    // Alguns anúncios vêm num formato mais novo, sem detailParams: o título e o
    // vendedor estão diretamente em exContent (title / richTitle / userNickName).
    const title = String(dp.title || ex.title || richTitleText(ex.richTitle) || "").trim();
    const price = toPrice(dp.soldPrice ?? cp.price ?? ex.price);
    // cartões que não são produtos (ex.: "大家都在搜", sugestões de pesquisa)
    if (!title || price == null) continue;
    seen.add(id);
    const { image, images } = pickImages(dp, ex);
    out.push({
      id,
      marketplace: "xianyu" as MarketplaceId,
      url: `https://h5.m.goofish.com/item?id=${id}`, // abre no telemóvel sem login
      title: title.slice(0, 300),
      priceCny: price,
      originalPriceCny: null,
      image,
      images,
      sellerName: dp.userNick || ex.userNickName ? String(dp.userNick || ex.userNickName) : undefined,
      sellerId: cp.seller_id ? String(cp.seller_id) : undefined,
      location: ex.area ? String(ex.area) : undefined,
      ...readTags(ex),
      ...readSeller(ex)
    });
  }
  return out;
}

/** Pesquisa no Xianyu via JustOneAPI (hospedado, sem login). */
export async function searchXianyuJoa(req: SearchReq): Promise<Product[] & { rawCount?: number }> {
  const resp = await searchRaw(req.q, req.page, JOA_SORT[req.sort] ?? "");
  const items: Product[] & { rawCount?: number } = normalizeSearch(resp).slice(0, req.limit);
  // n.º de cartões da página (inclui sugestões que não são produtos): diz se há página seguinte
  items.rawCount = Array.isArray(resp?.data?.resultList) ? resp.data.resultList.length : items.length;
  // o Xianyu ordena no total, mas dentro da página há pequenas trocas: alinha-as
  if (req.sort === "price_asc" || req.sort === "price_desc") {
    const dir = req.sort === "price_asc" ? 1 : -1;
    items.sort((a, b) => {
      if (a.priceCny == null) return 1; // sem preço vai sempre para o fim
      if (b.priceCny == null) return -1;
      return (a.priceCny - b.priceCny) * dir;
    });
  }
  return items;
}

/** Detalhe de um anúncio no formato dos blocos do goofish (itemDO, sellerDO,
 *  trackParams…), igual ao que a API de telemóvel (awesome.detail) devolve —
 *  para a extensão desenhar a página sem login. */
export async function detailXianyuJoa(itemId: string): Promise<any> {
  const resp = await detailRaw(itemId);
  const blocks = resp && resp.data;
  if (!blocks || !blocks.itemDO) { const e = new Error("Detalhe indisponível."); (e as any).code = "PROVIDER"; throw e; }
  return blocks;
}
