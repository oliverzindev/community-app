/*
 * Loja de um vendedor do Xianyu: todos os anúncios à venda (não só os que saíram na pesquisa).
 * O JustOneAPI não tem esta função; usa o actor do Apify "pizani/goofish-seller-product-list",
 * que lê a página pública do vendedor (goofish.com/personal?userId=…). ~$5 por 1000 produtos,
 * por isso: só Pro, máx. 40 produtos e cache de 6 h por vendedor.
 */
import "server-only";
import type { Product } from "@community/shared";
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

/** Converte as linhas do Apify em produtos, traduz os títulos e guarda 6 h. */
async function toProducts(raw: any[], userId: string, nick?: string): Promise<Product[]> {
  const items: Product[] = [];
  const seen = new Set<string>();
  for (const r of raw) {
    const id = String(r?.product_id ?? r?.id ?? r?.itemId ?? "").trim();
    if (!/^\d{6,}$/.test(id) || seen.has(id)) continue;
    if (r?.item_status && String(r.item_status).toLowerCase() === "sold") continue;
    const title = String(r?.title || "").trim();
    const p = price(r?.price);
    if (!title || p == null) continue;
    seen.add(id);
    const img = https(r?.image || r?.picUrl || r?.mainPic);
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
  const map = await titlesToPt(items.map((i) => i.title), MAX).catch(() => ({} as Record<string, string>));
  for (const it of items) it.titlePt = map[it.title] || it.title;
  cache.set(userId, { at: Date.now(), items });
  if (cache.size > 300) cache.delete(cache.keys().next().value as string);
  return items;
}

const APIFY = process.env.APIFY_BASE || "https://api.apify.com/v2";
function erro(msg: string, code: string, detail?: string): Error {
  const e = new Error(msg);
  (e as any).code = code;
  (e as any).detail = detail;
  return e;
}

async function apify(path: string, init?: RequestInit, timeoutMs = 50_000): Promise<any> {
  const token = process.env.APIFY_TOKEN;
  if (!token) throw erro("A loja do vendedor ainda não está ligada.", "NO_TOKEN");
  const sep = path.includes("?") ? "&" : "?";
  let res: Response;
  try {
    res = await fetch(`${APIFY}${path}${sep}token=${encodeURIComponent(token)}`, { ...init, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
  } catch (e) {
    throw erro("O serviço da loja não respondeu. Tenta de novo.", "NETWORK", (e as Error).message);
  }
  const text = await res.text();
  if (res.status === 401 || res.status === 403) throw erro("A loja do vendedor está indisponível de momento (acesso ao serviço recusado).", "AUTH", `Apify ${res.status}: ${text.slice(0, 160)}`);
  if (res.status === 402) throw erro("A loja do vendedor está indisponível de momento (o serviço ficou sem créditos).", "QUOTA", `Apify 402: ${text.slice(0, 160)}`);
  if (!res.ok) throw erro("O serviço da loja respondeu com erro. Tenta de novo.", "PROVIDER", `Apify ${res.status}: ${text.slice(0, 160)}`);
  try {
    return JSON.parse(text);
  } catch {
    throw erro("Resposta do serviço da loja ilegível.", "PROVIDER", text.slice(0, 160));
  }
}

export type StoreStep = { done: true; items: Product[] } | { done: false; runId: string };

/** Estado de uma execução do Apify; quando acaba, devolve os produtos. */
async function fromRun(run: any, userId: string, nick?: string): Promise<StoreStep> {
  const status = String(run?.status || "");
  if (status === "SUCCEEDED") {
    const raw = await apify(`/datasets/${run.defaultDatasetId}/items?clean=true&limit=${MAX * 2}`);
    return { done: true, items: await toProducts(Array.isArray(raw) ? raw : raw?.items || [], userId, nick) };
  }
  if (["FAILED", "ABORTED", "TIMED-OUT", "TIMING-OUT", "ABORTING"].includes(status))
    throw erro("Não foi possível ler a loja deste vendedor no Xianyu.", "RUN_" + status.replace("-", "_"), `Apify run ${run?.id}: ${status}${run?.statusMessage ? " · " + run.statusMessage : ""}`);
  return { done: false, runId: String(run?.id) };
}

/** Começa a ler a loja (ou devolve-a da cache). Espera até ~45 s; se não chegar, devolve o id para continuar. */
export async function startStore(userId: string, nick?: string): Promise<StoreStep> {
  const hit = cache.get(userId);
  if (hit && Date.now() - hit.at < TTL) return { done: true, items: hit.items };
  const r = await apify(`/acts/${ACTOR}/runs?waitForFinish=45&memory=1024`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url: storeUrl(userId), maxItems: MAX, excludeSold: true })
  }, 55_000);
  return fromRun(r?.data, userId, nick);
}

/** Continua uma leitura começada antes (espera até ~45 s de cada vez). */
export async function continueStore(runId: string, userId: string, nick?: string): Promise<StoreStep> {
  const hit = cache.get(userId);
  if (hit && Date.now() - hit.at < TTL) return { done: true, items: hit.items };
  const r = await apify(`/actor-runs/${encodeURIComponent(runId)}?waitForFinish=45`, undefined, 55_000);
  return fromRun(r?.data, userId, nick);
}
