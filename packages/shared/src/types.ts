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
}

export type SortKey = "relevance" | "newest" | "price_asc" | "price_desc";

export interface SearchRequest {
  q: string;
  marketplace: MarketplaceId;
  sort?: SortKey;
  page?: number;
  priceMin?: number;
  priceMax?: number;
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
}

export interface ProductSeller {
  nick: string;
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
}
