/*
 * Detalhe de um anúncio do Xianyu, normalizado e traduzido para PT.
 * Fonte: JustOneAPI (get-item-detail, formato nativo goofish: itemDO + sellerDO).
 * Cada chamada ao fornecedor custa dinheiro, por isso há cache em memória
 * (por instância) e a rota pede cache ao CDN.
 */
import "server-only";
import { unstable_cache } from "next/cache";
import type { ProductDetail, ProductSpec } from "@community/shared";
import { detailXianyuJoa } from "./justoneapi";
import { textsToPt, titlesToPt } from "./translate";
import { extractSpecs } from "./spec-extract";

const TTL_MS = 30 * 60 * 1000;
const cache = new Map<string, { at: number; item: ProductDetail }>();

/** Nomes de especificação mais comuns no Xianyu — tradução fixa, sem gastar API. */
const SPEC_PT: Record<string, string> = {
  品牌: "Marca",
  型号: "Modelo",
  存储容量: "Armazenamento",
  // no Xianyu, 内存/内存容量 é quase sempre o armazenamento (ex.: 128GB); a RAM é 运行内存
  内存: "Armazenamento",
  内存容量: "Armazenamento",
  机身内存: "Armazenamento",
  运行内存: "Memória RAM",
  版本: "Versão",
  成色: "Estado",
  拆修和功能: "Reparações e funcionamento",
  颜色: "Cor",
  尺码: "Tamanho",
  尺寸: "Tamanho",
  分类: "Categoria",
  适用性别: "Género",
  材质: "Material",
  系列: "Série",
  屏幕尺寸: "Ecrã",
  处理器: "Processador",
  硬盘容量: "Disco",
  显卡: "Placa gráfica",
  网络类型: "Rede",
  保修期: "Garantia",
  购买渠道: "Canal de compra",
  货号: "Referência"
};

const VALUE_PT: Record<string, string> = {
  全新: "Novo",
  几乎全新: "Quase novo",
  "99新": "99% novo",
  "95新": "95% novo",
  "9成新": "90% novo",
  轻微使用痕迹: "Ligeiras marcas de uso",
  明显使用痕迹: "Marcas de uso visíveis",
  无任何维修: "Sem reparações",
  大陆国行: "China continental (oficial)",
  国行: "China continental (oficial)",
  港版: "Hong Kong",
  美版: "EUA",
  日版: "Japão",
  其他: "Outro"
};

const TAG_PT: Record<string, string> = {
  包邮: "Portes grátis na China",
  可自提: "Recolha em mão",
  验货宝: "Inspeção disponível",
  严选: "Seleção verificada",
  "24小时发货": "Envio em 24 h",
  "48小时发货": "Envio em 48 h",
  七天无理由退货: "Devolução em 7 dias",
  "7天无理由退货": "Devolução em 7 dias",
  急售: "Venda urgente",
  可小刀: "Preço negociável"
};

const REPLY_PT: Record<string, string> = {
  分钟: "minutos",
  小时: "hora(s)",
  天: "dia(s)"
};

function https(u: unknown): string {
  const s = typeof u === "string" ? u : "";
  if (!s) return "";
  return (s.startsWith("//") ? "https:" + s : s).replace(/^http:/, "https:");
}

function num(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const n = Number(String(raw).replace(/[^\d.]/g, ""));
  return Number.isFinite(n) ? n : null;
}

function replyTimePt(raw: unknown): string | undefined {
  const s = typeof raw === "string" ? raw.trim() : "";
  if (!s) return undefined;
  const m = s.match(/^(\d+)\s*(分钟|小时|天)/);
  return m ? `${m[1]} ${REPLY_PT[m[2]]}` : s;
}

/** Converte os blocos nativos do goofish no nosso ProductDetail (sem traduções). */
export function normalizeDetail(id: string, b: any): ProductDetail {
  const it = b?.itemDO || {};
  const s = b?.sellerDO || {};

  const images: string[] = (Array.isArray(it.imageInfos) ? it.imageInfos : [])
    .map((x: any) => https(x?.url))
    .filter(Boolean);
  if (!images.length && it.defaultPicture) images.push(https(it.defaultPicture));

  const specs: ProductSpec[] = (Array.isArray(it.cpvLabels) ? it.cpvLabels : [])
    .map((c: any) => ({ label: String(c?.propertyName || ""), value: String(c?.valueName || "") }))
    .filter((c: ProductSpec) => c.label && c.value);

  const tagTexts = new Set<string>();
  for (const list of [it.priceRelativeTags, it.commonTags, it.descRelativeTags]) {
    if (Array.isArray(list)) list.forEach((t: any) => t?.text && tagTexts.add(String(t.text)));
  }

  const originalPrice = num(it.originalPrice);
  const created = num(it.gmtCreate);

  return {
    id,
    marketplace: "xianyu",
    url: `https://h5.m.goofish.com/item?id=${id}`, // abre no telemóvel sem login
    title: String(it.title || ""),
    desc: String(it.desc || "").trim(),
    priceCny: num(it.soldPrice ?? it.defaultPrice),
    originalPriceCny: originalPrice && originalPrice > 0 ? originalPrice : null,
    postageCny: num(it.transportFee),
    images: [...new Set(images)].slice(0, 12),
    specs,
    tags: [...tagTexts].slice(0, 6).map((text) => ({ text })),
    location: String(s.publishCity || s.city || "") || undefined,
    createdAt: created,
    views: num(it.browseCnt),
    wants: num(it.wantCnt),
    favorites: num(it.collectCnt ?? it.favorCnt),
    // itemStatus 0 = à venda; outros valores = vendido/retirado
    available: String(it.itemStatus ?? "0") === "0",
    seller: s.nick
      ? {
          nick: String(s.nick),
          userId: /^\d+$/.test(String(s.sellerId ?? "")) ? String(s.sellerId) : undefined,
          avatar: https(s.portraitUrl) || undefined,
          city: String(s.city || "") || undefined,
          regDays: num(s.userRegDay),
          soldCount: num(s.hasSoldNumInteger),
          itemCount: num(s.itemCount),
          replyRate: s.replyRatio24h ? String(s.replyRatio24h) : undefined,
          replyTime: replyTimePt(s.replyInterval),
          creditLevel: s.zhimaLevelInfo?.levelCode ? String(s.zhimaLevelInfo.levelCode) : undefined,
          creditText: s.zhimaLevelInfo?.levelName ? String(s.zhimaLevelInfo.levelName) : undefined,
          verified: Array.isArray(s.identityTags) && s.identityTags.some((t: any) => /实人认证/.test(String(t?.text || "")))
        }
      : undefined
  };
}

/** "Apple/苹果" → "Apple": marcas com nome latino não se traduzem (苹果 = maçã). */
function latinBrand(value: string): string | undefined {
  const m = value.match(/^([A-Za-z0-9][\w .&'+-]*)\s*\/\s*[\u3400-\u9fff]/);
  return m ? m[1].trim() : undefined;
}

/** Preenche os campos *Pt. Falhas de tradução deixam o original (nunca rebentam o pedido). */
async function translateDetail(d: ProductDetail): Promise<ProductDetail> {
  const specsTodo = d.specs.filter((sp) => !SPEC_PT[sp.label] || !(VALUE_PT[sp.value] || latinBrand(sp.value)));
  const tagsTodo = d.tags.filter((t) => !TAG_PT[t.text]);
  const free = [
    d.desc,
    ...specsTodo.flatMap((sp) => [SPEC_PT[sp.label] ? "" : sp.label, VALUE_PT[sp.value] || latinBrand(sp.value) ? "" : sp.value]),
    ...tagsTodo.map((t) => t.text),
    d.seller?.creditText || "",
    d.location || ""
  ];

  const [titles, out] = await Promise.all([
    d.title ? titlesToPt([d.title], 1).catch(() => ({} as Record<string, string>)) : Promise.resolve({} as Record<string, string>),
    textsToPt(free).catch(() => free.map(() => null))
  ]);

  let k = 1;
  const translated = new Map<ProductSpec, { l?: string; v?: string }>();
  for (const sp of specsTodo) {
    const l = out[k++] || undefined;
    const v = out[k++] || undefined;
    translated.set(sp, { l, v });
  }
  const tagOut = new Map<string, string | undefined>();
  for (const t of tagsTodo) tagOut.set(t.text, out[k++] || undefined);
  const creditPt = out[k++] || undefined;
  const locationPt = out[k++] || undefined;

  return {
    ...d,
    titlePt: titles[d.title] || undefined,
    descPt: out[0] || undefined,
    specs: d.specs.map((sp) => ({
      ...sp,
      labelPt: SPEC_PT[sp.label] || translated.get(sp)?.l,
      valuePt: VALUE_PT[sp.value] || latinBrand(sp.value) || translated.get(sp)?.v
    })),
    tags: d.tags.map((t) => ({ ...t, textPt: TAG_PT[t.text] || tagOut.get(t.text) })),
    location: locationPt && locationPt !== d.location ? `${locationPt} (${d.location})` : d.location,
    seller: d.seller ? { ...d.seller, creditText: creditPt || d.seller.creditText } : undefined
  };
}

export async function getXianyuDetail(id: string): Promise<ProductDetail> {
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.item;
  const blocks = await detailXianyuJoa(id);
  const base = await translateDetail(normalizeDetail(id, blocks));
  // vendedor sem especificações: tira-as do título e da descrição (grátis, sem IA)
  const extra = base.specs.length < 2 ? extractSpecs(base.title, base.desc) : [];
  const have = new Set(base.specs.map((s) => s.labelPt || s.label));
  const item = extra.length ? { ...base, specs: [...base.specs, ...extra.filter((s) => !have.has(s.label))] } : base;
  cache.set(id, { at: Date.now(), item });
  if (cache.size > 500) cache.delete(cache.keys().next().value as string);
  return item;
}

/* ------------------------------------------------------------------------------------------
 * Detalhe partilhado (Vercel Data Cache): o anúncio em bruto fica 12 h, o traduzido 7 dias.
 * Assim, um produto que alguém já abriu abre logo para toda a gente.
 * ------------------------------------------------------------------------------------------ */
const rawDetail = (id: string) =>
  unstable_cache(async () => normalizeDetail(id, await detailXianyuJoa(id)), ["detalhe-raw-v1", id], { revalidate: 12 * 3600 })();

function withSpecs(base: ProductDetail): ProductDetail {
  const extra = base.specs.length < 2 ? extractSpecs(base.title, base.desc) : [];
  const have = new Set(base.specs.map((s) => s.labelPt || s.label));
  return extra.length ? { ...base, specs: [...base.specs, ...extra.filter((s) => !have.has(s.label))] } : base;
}

const translatedDetail = (id: string) =>
  unstable_cache(
    async () => {
      const t = await translateDetail(await rawDetail(id));
      if (t.desc && !t.descPt) throw new Error("tradução por fazer"); // não guarda meia tradução
      return withSpecs(t);
    },
    ["detalhe-pt-v1", id],
    { revalidate: 7 * 86400 }
  )();

const espera = (ms: number) => new Promise<null>((r) => setTimeout(() => r(null), ms));

/**
 * Detalhe rápido: se a tradução não chegar em `budgetMs`, devolve já o anúncio (com as especificações
 * tiradas do título/descrição) e `pending: true`; o site pede a versão traduzida a seguir.
 */
export async function getXianyuDetailFast(id: string, budgetMs = 2500): Promise<{ item: ProductDetail; pending: boolean }> {
  const full = translatedDetail(id).catch(() => getXianyuDetail(id));
  if (budgetMs <= 0) return { item: await full, pending: false };
  const raw = rawDetail(id);
  const first = await Promise.race([full, espera(budgetMs)]);
  if (first) return { item: first, pending: false };
  return { item: withSpecs(await raw), pending: true };
}
