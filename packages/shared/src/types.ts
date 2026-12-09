import type { MarketplaceId } from "./brand";

/** Produto normalizado devolvido pela API (qualquer marketplace). */
export interface Product {
  id: string;
  marketplace: MarketplaceId;
  url: string;
  title: string;
  titlePt?: string;
  priceCny: number | null;
  originalPriceCny?: number | null;
  image: string;
  images?: string[];
  sellerName?: string;
  sellerId?: string;
  sellerCredit?: string;
  location?: string;
  /** Estado oficial do anúncio no Xianyu, original (ex.: 几乎全新) e em PT. */
  condition?: string;
  conditionPt?: string;
  /** novo = 全新; usado = qualquer outro estado declarado. Ausente se o anúncio não declarar. */
  conditionKind?: "novo" | "usado";
  /** Anúncio com inspeção oficial do Xianyu (验货宝). */
  inspection?: boolean;
  freeShipping?: boolean;
  /** Etiquetas do Xianyu nos resultados (fishTags): */
  /** 卖家信用极好 — crédito do vendedor excelente. */
  trustedSeller?: boolean;
  /** 百分百好评 — 100% de avaliações positivas. */
  allPositive?: boolean;
  /** N人想要 — quantas pessoas querem o anúncio. */
  wants?: number;
  /** 已降X元 — quanto o preço já baixou (CNY). */
  priceDropCny?: number;
  /** 48小时发货 — envio em 48 h. */
  ship48h?: boolean;
  /** 七天无理由退货 — devolução em 7 dias. */
  returns7d?: boolean;
  /** 描述不符包邮退 — devolução grátis se não corresponder à descrição. */
  returnIfNotAsDescribed?: boolean;
  /** Vendedor (cartão da loja no resultado). */
  sellerAvatar?: string;
  sellerReviews?: number;
  /** Taxa de avaliações positivas, 0–100. */
  sellerPositiveRate?: number;
  /** Vendedor com loja (鱼小铺). */
  sellerIsShop?: boolean;
  /** Textos originais do cartão do vendedor (ex.: "154条评价"), para conferir a leitura. */
  sellerLabels?: string[];
}

export type SortKey = "relevance" | "newest" | "price_asc" | "price_desc";

export interface SearchRequest {
  q: string;
  marketplace: MarketplaceId;
  sort?: SortKey;
  page?: number;
  priceMin?: number;
  priceMax?: number;
  /** "photo" quando a pesquisa veio de uma foto (conta igual, mas fica registado). */
  kind?: "text" | "photo";
  /** Páginas >1: a mesma pesquisa em chinês da 1.ª página, com a assinatura do servidor (qSig). */
  qZh?: string;
  qSig?: string;
  /** quantas páginas seguidas pedir de uma vez, a partir de `page` (1 a 3) */
  pages?: number;
  /** filtros (preço em euros, estado, lojas): o servidor junta páginas até haver produtos que passem */
  filtro?: {
    minEur?: number | null;
    maxEur?: number | null;
    novo?: boolean;
    usado?: boolean;
    inspecao?: boolean;
    melhores?: boolean;
    confiavel?: boolean;
  } | null;
  /** repetir a última pesquisa (outros filtros ou outra ordem) sem gastar uma pesquisa do plano */
  refiltro?: boolean;
}

export interface SearchResponse {
  ok: boolean;
  provider?: string;
  marketplace?: MarketplaceId;
  query?: string;
  items?: Product[];
  cached?: boolean;
  tookMs?: number;
  error?: string;
  code?: string;
  /** Pesquisas do plano depois desta (só na 1.ª página). */
  quota?: AccountQuota | null;
  /** Há mais páginas no Xianyu (conta os cartões da página, não só os produtos que sobraram). */
  hasMore?: boolean;
  /** Assinatura de `query` para reutilizar nas páginas seguintes. */
  qSig?: string;
  /** última página da API incluída nesta resposta */
  lastPage?: number;
  /** alguns títulos ainda não vêm traduzidos: o site pede-os a /api/titulos */
  pendingTitles?: boolean;
  /** a resposta já vem filtrada pelo servidor */
  filtrado?: boolean;
  /** quantas páginas do Xianyu o servidor viu para esta resposta */
  scanned?: number;
}

export interface AccountQuota {
  plan: string;
  plan_name: string;
  limit: number;
  used: number;
  remaining: number;
  resets_at: string;
  /** "week" no plano Grátis (6 por semana), "day" no Pro (10 por dia) */
  period?: "day" | "week" | "month";
  is_admin: boolean;
}

export interface RateInfo {
  rate: number | null;
  date?: string | null;
  source?: string | null;
}

/** Especificação do anúncio (ex.: Marca → Apple). */
export interface ProductSpec {
  label: string;
  value: string;
  labelPt?: string;
  valuePt?: string;
  /** true = o vendedor não preencheu; o site tirou-a do título/descrição */
  auto?: boolean;
}

export interface ProductSeller {
  nick: string;
  /** id numérico do vendedor no Xianyu (abre a loja: goofish.com/personal?userId=) */
  userId?: string;
  avatar?: string;
  city?: string;
  /** dias desde o registo */
  regDays?: number | null;
  soldCount?: number | null;
  itemCount?: number | null;
  /** ex.: "63%" */
  replyRate?: string;
  /** já traduzido, ex.: "1 hora" */
  replyTime?: string;
  /** nível de crédito Zhima, ex.: "A" */
  creditLevel?: string;
  creditText?: string;
  verified?: boolean;
}

/** Detalhe completo de um anúncio, normalizado e traduzido no servidor. */
export interface ProductDetail {
  id: string;
  marketplace: MarketplaceId;
  url: string;
  title: string;
  titlePt?: string;
  desc: string;
  descPt?: string;
  priceCny: number | null;
  originalPriceCny?: number | null;
  postageCny?: number | null;
  images: string[];
  specs: ProductSpec[];
  tags: { text: string; textPt?: string }[];
  location?: string;
  createdAt?: number | null;
  views?: number | null;
  wants?: number | null;
  favorites?: number | null;
  /** false quando o anúncio já foi vendido/retirado */
  available: boolean;
  seller?: ProductSeller;
}

export interface ProductDetailResponse {
  ok: boolean;
  item?: ProductDetail;
  error?: string;
  code?: string;
  /** a tradução ainda está a ser feita: pedir de novo com ?full=1 */
  pending?: boolean;
}
