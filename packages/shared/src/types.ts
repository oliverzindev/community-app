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

/** Especificação de um anúncio (ex.: Marca → Nintendo). */
export interface ProductSpec {
  label: string;
  labelPt?: string;
  value: string;
  valuePt?: string;
}

/** Detalhe completo de um anúncio, normalizado e traduzido no servidor. */
export interface ProductDetail {
  id: string;
  marketplace: MarketplaceId;
  url: string;
  title: string;
  titlePt?: string;
  description: string;
  descriptionPt?: string;
  priceCny: number | null;
  priceMaxCny?: number | null;
  shippingCny?: number | null;
  images: string[];
  specs: ProductSpec[];
  status?: string;
  wantCount?: number | null;
  favoriteCount?: number | null;
  viewCount?: number | null;
  stock?: number | null;
  createdAt?: number | null;
  seller?: {
    name: string;
    avatar?: string;
    city?: string;
    soldCount?: number | null;
    itemCount?: number | null;
    positiveRate?: string;
    replyRate?: string;
    replyTime?: string;
    lastSeen?: string;
    memberDays?: number | null;
    verified?: boolean;
    business?: boolean;
    bio?: string;
    bioPt?: string;
  };
}

export interface ProductDetailResponse {
  ok: boolean;
  item?: ProductDetail;
  cached?: boolean;
  error?: string;
  code?: string;
}
