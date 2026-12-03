/*
 * Loja de um vendedor do Xianyu: todos os anúncios à venda (não só os que saíram na pesquisa).
 * O JustOneAPI não tem esta função; usa o actor do Apify "pizani/goofish-seller-product-list",
 * que lê a página pública do vendedor (goofish.com/personal?userId=…). ~$5 por 1000 produtos,
 * por isso: só Pro, máx. 40 produtos e cache de 6 h por vendedor.
 */
import "server-only";
import type { Product } from "@community/shared";
import { apifyRun } from "./providers";
import { titlesToPt } from "./translate";

const ACTOR = "pizani~goofish-seller-product-list";
const MAX = 40;
const TTL = 6 * 3600_000;
const cache = new Map<string, { at: number; items: Product[] }>();

export const storeUrl = (userId: string) => `https://www.goofish.com/personal?userId=${userId}`;
export const storeConfigured = () => Boolean(process.env.APIFY_TOKEN);

function price(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const m = String(v ?? "").replace(/[,\s]/g, "").match(/\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : null;
}
const https = (u: unknown) => {
  const s = typeof u === "string" ? u : "";
  return s ? (s.startsWith("//") ? "https:" + s : s).replace(/^http:/, "https:") : "";
};

export async function sellerStore(userId: string, nick?: string): Promise<Product[]> {
  const hit = cache.get(userId);
  if (hit && Date.now() - hit.at < TTL) return hit.items;
  const token = process.env.APIFY_TOKEN;
  if (!token) {
    const e = new Error("A loja do vendedor ainda não está ligada.");
    (e as any).code = "NO_TOKEN";
    throw e;
  }
  const raw = await apifyRun(ACTOR, { url: storeUrl(userId), maxItems: MAX, excludeSold: true }, token, 55_000);
  const items: Product[] = [];
  const seen = new Set<string>();
  for (const r of raw) {
    const id = String(r?.product_id ?? r?.id ?? "").trim();
    if (!/^\d{6,}$/.test(id) || seen.has(id)) continue;
    if (r?.item_status && String(r.item_status).toLowerCase() === "sold") continue;
    const title = String(r?.title || "").trim();
    const p = price(r?.price);
    if (!title || p == null) continue;
    seen.add(id);
    const img = https(r?.image);
    items.push({
      id,
      marketplace: "xianyu",
      url: `https://h5.m.goofish.com/item?id=${id}`,
      title: title.slice(0, 300),
      priceCny: p,
      originalPriceCny: null,
      image: img,
      images: img ? [img] : [],
      sellerName: nick
    } as Product);
    if (items.length >= MAX) break;
  }
  const map = await titlesToPt(items.map((i) => i.title), MAX);
  for (const it of items) it.titlePt = map[it.title] || it.title;
  cache.set(userId, { at: Date.now(), items });
  if (cache.size > 300) cache.delete(cache.keys().next().value as string);
  return items;
}
