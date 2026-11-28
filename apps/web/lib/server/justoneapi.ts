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

const BASE = "https://api.justoneapi.com";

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
  try { return JSON.parse(text); }
  catch { const e = new Error("Resposta do JustOneAPI ilegível."); (e as any).code = "PROVIDER"; throw e; }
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
