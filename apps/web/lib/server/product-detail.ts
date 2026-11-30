/*
 * Detalhe de produto para a janela "especificações" do site.
 * Pega nos blocos nativos do Xianyu (via JustOneAPI), extrai só o que interessa
 * ao comprador e traduz para português. Cache em memória para não pagar duas
 * vezes o mesmo anúncio (cada detalhe custa um pedido na JustOneAPI).
 */
import "server-only";
import type { ProductDetail, ProductSpec } from "@community/shared";
import { detailXianyuJoa } from "./justoneapi";
import { titlesToPt } from "./translate";

const CJK = /[㐀-鿿]/;
const TTL = 30 * 60 * 1000;
const cache = new Map<string, { at: number; item: ProductDetail }>();

/** Nomes de especificação frequentes — traduzidos localmente (rápido e consistente). */
const SPEC_PT: Record<string, string> = {
  分类: "Categoria",
  品牌: "Marca",
  型号: "Modelo",
  成色: "Estado",
  颜色: "Cor",
  尺码: "Tamanho",
  尺寸: "Tamanho",
  版本: "Versão",
  内存: "Memória",
  运行内存: "RAM",
  存储容量: "Armazenamento",
  容量: "Capacidade",
  网络制式: "Rede",
  电池健康: "Saúde da bateria",
  电池效率: "Saúde da bateria",
  保修期: "Garantia",
  购买渠道: "Canal de compra",
  适用性别: "Género",
  材质: "Material",
  款式: "Estilo",
  系列: "Série",
  年份: "Ano",
  货号: "Referência",
  码数: "Tamanho",
  鞋码: "Tamanho",
  功能: "Funções",
  屏幕尺寸: "Ecrã",
  处理器: "Processador",
  显卡: "Placa gráfica",
  硬盘容量: "Disco",
  拆修情况: "Reparações",
  维修情况: "Reparações",
  验货: "Inspeção"
};

const VALUE_PT: Record<string, string> = {
  全新: "Novo",
  几乎全新: "Quase novo",
  "99新": "Como novo (99%)",
  "95新": "Muito bom (95%)",
  "9成新": "Bom (90%)",
  "8成新": "Usado (80%)",
  "7成新": "Usado (70%)",
  无拆无修: "Nunca aberto nem reparado",
  国行: "Versão China continental",
  港版: "Versão Hong Kong",
  日版: "Versão Japão",
  美版: "Versão EUA"
};

function n(v: unknown): number | null {
  const x = Number(v);
  return Number.isFinite(x) ? x : null;
}

function https(u: unknown): string {
  const s = typeof u === "string" ? u.trim() : "";
  if (!s) return "";
  return (s.startsWith("//") ? "https:" + s : s).replace(/^http:/, "https:");
}

function lastSeenPt(s?: string): string | undefined {
  if (!s) return undefined;
  if (/刚刚/.test(s)) return "Online agora";
  const m = s.match(/(\d+)\s*(分钟|小时|天|个月|月)/);
  if (!m) return undefined;
  const unit = { 分钟: "min", 小时: "h", 天: "dias", 个月: "meses", 月: "meses" }[m[2]]!;
  return `Online há ${m[1]} ${unit}`;
}

function replyTimePt(s?: string): string | undefined {
  if (!s) return undefined;
  const m = s.match(/(\d+)\s*(分钟|小时|天)/);
  if (!m) return undefined;
  return `${m[1]} ${{ 分钟: "min", 小时: "h", 天: "dias" }[m[2]]}`;
}

/**
 * Gíria de estado do Xianyu: "99新" = 99% novo, "9成新" = 90% novo. Sem isto o
 * tradutor automático lê "nova por 99", o que engana quem compra.
 */
function preTranslate(t: string): string {
  return t
    .replace(/(\d)成新/g, (_, d) => `${d}0%新`)
    .replace(/(\d{2})新/g, "$1%新")
    .replace(/全新/g, "100%新");
}

/** "Nintendo/任天堂" → "Nintendo": a parte latina já é o nome da marca. */
function latinPart(v: string): string | undefined {
  const m = v.match(/^([A-Za-z0-9][A-Za-z0-9 .&+'-]*)\s*\/\s*[㐀-鿿]/) || v.match(/^[㐀-鿿]+\s*\/\s*([A-Za-z0-9][A-Za-z0-9 .&+'-]*)$/);
  return m ? m[1].trim() : undefined;
}

/** Divide texto em pedaços ≤ max caracteres, respeitando parágrafos. */
function chunks(text: string, max = 440): string[] {
  const out: string[] = [];
  let cur = "";
  for (const para of text.split(/\n+/).map((p) => p.trim()).filter(Boolean)) {
    const pieces = para.length > max ? para.match(new RegExp(`.{1,${max}}`, "gs")) || [para] : [para];
    for (const p of pieces) {
      if ((cur + "\n" + p).length > max && cur) {
        out.push(cur);
        cur = p;
      } else cur = cur ? cur + "\n" + p : p;
    }
  }
  if (cur) out.push(cur);
  return out;
}

export function normalizeDetail(id: string, b: any): ProductDetail {
  const it = b?.itemDO || {};
  const s = b?.sellerDO || {};

  const images = (Array.isArray(it.imageInfos) ? it.imageInfos : [])
    .map((x: any) => https(x?.url))
    .filter(Boolean);

  const specs: ProductSpec[] = [];
  const seen = new Set<string>();
  const push = (label?: string, value?: string) => {
    if (!label || !value) return;
    const k = `${label}:${value}`;
    if (seen.has(k)) return;
    seen.add(k);
    specs.push({ label, value });
  };
  for (const x of Array.isArray(it.itemLabelExtList) ? it.itemLabelExtList : []) push(x?.propertyText, x?.text);
  for (const x of Array.isArray(it.cpvLabels) ? it.cpvLabels : []) push(x?.propertyName, x?.valueName);

  const status = String(it.itemStatus ?? "") === "0" ? "Disponível" : it.itemStatusStr ? "Indisponível" : undefined;

  return {
    id,
    marketplace: "xianyu",
    url: `https://www.goofish.com/item?id=${id}`,
    title: String(it.title || "").trim(),
    description: String(it.desc || "").trim(),
    priceCny: n(it.soldPrice ?? it.minPrice),
    priceMaxCny: n(it.maxPrice) && n(it.maxPrice) !== n(it.soldPrice ?? it.minPrice) ? n(it.maxPrice) : null,
    shippingCny: n(it.transportFee),
    images,
    specs,
    status,
    wantCount: n(it.wantCnt),
    favoriteCount: n(it.collectCnt),
    viewCount: n(it.browseCnt),
    stock: n(it.quantity),
    createdAt: n(it.gmtCreate),
    seller: s && (s.nick || s.uniqueName)
      ? {
          name: String(s.nick || s.uniqueName),
          avatar: https(s.portraitUrl) || undefined,
          city: s.city || s.publishCity || undefined,
          soldCount: n(s.hasSoldNumInteger),
          itemCount: n(s.itemCount),
          positiveRate: s.newGoodRatioRate || undefined,
          replyRate: s.replyRatio24h || undefined,
          replyTime: replyTimePt(s.replyInterval),
          lastSeen: lastSeenPt(s.lastVisitTime),
          memberDays: n(s.userRegDay),
          verified: String(s.zhimaAuth) === "true",
          business: s.operatorIdentityType === "LICENSED_BUSINESS",
          bio: s.signature ? String(s.signature).trim() : undefined
        }
      : undefined
  };
}

/** Traduz título, descrição, especificações e bio (best-effort: falhas ficam em chinês). */
export async function translateDetail(d: ProductDetail): Promise<ProductDetail> {
  const descParts = chunks(preTranslate(d.description.slice(0, 2200)));
  const title = preTranslate(d.title);
  const specTexts: string[] = [];
  for (const sp of d.specs) {
    if (SPEC_PT[sp.label]) sp.labelPt = SPEC_PT[sp.label];
    else if (CJK.test(sp.label)) specTexts.push(sp.label);
    if (VALUE_PT[sp.value]) sp.valuePt = VALUE_PT[sp.value];
    else if (latinPart(sp.value)) sp.valuePt = latinPart(sp.value);
    else if (CJK.test(sp.value)) specTexts.push(sp.value);
  }
  const bio = d.seller?.bio && CJK.test(d.seller.bio) ? d.seller.bio.slice(0, 440) : "";
  const city = d.seller?.city && CJK.test(d.seller.city) ? d.seller.city : "";
  const all = [title, ...descParts, ...specTexts, preTranslate(bio), city].filter((t) => t && CJK.test(t));
  const map = await titlesToPt(all, 40);
  // o tradutor gratuito às vezes falha um pedido isolado: repete uma vez o que faltou
  const missing = all.filter((t) => !map[t]);
  if (missing.length) Object.assign(map, await titlesToPt(missing, 40));

  const tr = (t?: string) => (t && map[t] ? map[t] : undefined);
  const descPt = descParts.map((p) => map[p] || p).join("\n");
  return {
    ...d,
    titlePt: tr(title),
    descriptionPt: descParts.some((p) => map[p]) ? descPt : undefined,
    specs: d.specs.map((sp) => ({
      ...sp,
      labelPt: sp.labelPt || tr(sp.label),
      valuePt: sp.valuePt || tr(sp.value)
    })),
    seller: d.seller ? { ...d.seller, bioPt: tr(preTranslate(bio)), city: tr(city) || d.seller.city } : undefined
  };
}

export async function getProductDetail(id: string): Promise<{ item: ProductDetail; cached: boolean }> {
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < TTL) return { item: hit.item, cached: true };
  const blocks = await detailXianyuJoa(id);
  const item = await translateDetail(normalizeDetail(id, blocks));
  if (cache.size > 300) cache.delete(cache.keys().next().value as string);
  cache.set(id, { at: Date.now(), item });
  return { item, cached: false };
}
