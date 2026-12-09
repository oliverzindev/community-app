import { NextResponse } from "next/server";
import type { SearchResponse } from "@community/shared";
import { runFilteredBlock, runSearchBlock, verifyQuery } from "@/lib/server/search";
import { limparFiltro } from "@/lib/filtro";
import { currentUser, getQuota, missingFunction, userIsPro, FREE_MAX_API_PAGE } from "@/lib/server/account";
import { dentroDoLimite, MUITOS_PEDIDOS } from "@/lib/server/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// A pesquisa envolve o actor externo + traduções; damos margem de tempo à função.
export const maxDuration = 60;

function clampInt(v: unknown, min: number, max: number, def: number) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def;
}

export async function POST(req: Request) {
  let body: any = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Pedido inválido." } satisfies SearchResponse, { status: 400 });
  }

  const qPt = String(body.q || "").trim().slice(0, 100);
  if (qPt.length < 2) return NextResponse.json({ ok: false, error: "Pesquisa demasiado curta." } satisfies SearchResponse, { status: 400 });

  const marketplace = body.marketplace === "taobao" ? "taobao" : "xianyu"; // Xianyu e Taobao ligados nesta fase
  const sort = ["relevance", "newest", "price_asc", "price_desc"].includes(body.sort) ? body.sort : "relevance";
  const page = clampInt(body.page, 1, 50, 1);
  // um bloco de páginas seguidas pedido de uma vez (mais rápido: vão em paralelo)
  const count = clampInt(body.pages, 1, 3, 1);
  const lastPage = page + count - 1;

  const kind = body.kind === "photo" ? "photo" : "text";

  // Pesquisar exige conta. A contagem é feita na base de dados (o browser não mexe nela):
  // página 1 = pesquisa nova (gasta 1 do plano); páginas seguintes da mesma pesquisa não gastam.
  const { supabase, user } = await currentUser();
  if (!supabase || !user)
    return NextResponse.json({ ok: false, code: "AUTH_REQUIRED", error: "Entra na tua conta para pesquisar." } satisfies SearchResponse, { status: 401 });

  const filtro = limparFiltro(body.filtro);
  // Mudar filtros ou ordem repete a última pesquisa (com a pesquisa em chinês assinada pelo
  // servidor): não gasta uma pesquisa do plano, como mudar de página.
  const signedZh = typeof body.qZh === "string" && body.qZh && verifyQuery(qPt, body.qZh, body.qSig) ? (body.qZh as string) : undefined;
  const repete = page === 1 && body.refiltro === true && !!signedZh;

  const precisaPro = kind === "photo" || lastPage > FREE_MAX_API_PAGE || !!filtro;
  const pro = precisaPro ? await userIsPro(supabase) : false;
  // Com filtros, o Grátis só procura nas mesmas páginas que pode ver (o servidor junta-as)
  const maxPage = pro ? 50 : FREE_MAX_API_PAGE;

  // Funções Pro: pesquisa por foto e páginas além da 2.ª página do site
  if ((kind === "photo" || lastPage > FREE_MAX_API_PAGE || (filtro && page > maxPage)) && !pro)
    return NextResponse.json(
      { ok: false, code: "PRO_REQUIRED", error: kind === "photo" ? "A pesquisa por foto é do plano Pro." : "No plano Grátis vês a 1.ª página (20 produtos). Passa para o Pro para ver as seguintes." } as SearchResponse,
      { status: 403 }
    );

  // com filtros cada pedido pode ver várias páginas do Xianyu (pagas): limite próprio contra abusos
  if (filtro && !(await dentroDoLimite(supabase, "filtros", { uid: user.id })))
    return NextResponse.json({ ok: false, code: "RATE_LIMIT", error: MUITOS_PEDIDOS } as SearchResponse, { status: 429 });

  let logId: number | null = null;
  if (page === 1 && !repete) {
    const { data, error } = await supabase.rpc("consume_search", { p_q: qPt, p_kind: kind, p_marketplace: marketplace });
    if (error && !missingFunction(error)) {
      console.error("[search] consume_search", error.message);
      return NextResponse.json({ ok: false, code: "QUOTA_ERROR", error: "Não foi possível verificar o teu plano. Tenta de novo." } satisfies SearchResponse, { status: 503 });
    }
    const r = data as { ok: boolean; reason?: string; log_id?: number } | null;
    if (r && !r.ok) {
      const quota = await getQuota(supabase);
      return NextResponse.json({ ok: false, code: "LIMIT", error: quota?.period === "day" ? "Chegaste ao limite de pesquisas de hoje." : quota?.period === "week" ? "Chegaste ao limite de pesquisas desta semana." : "Chegaste ao limite de pesquisas deste mês.", quota } as SearchResponse, { status: 402 });
    }
    logId = r?.log_id ?? null;
  } else {
    // páginas seguintes não gastam do plano, mas cada uma é um pedido pago: trava scripts
    if (!(await dentroDoLimite(supabase, "paginas", { uid: user.id })))
      return NextResponse.json({ ok: false, code: "RATE_LIMIT", error: MUITOS_PEDIDOS } as SearchResponse, { status: 429 });
    const { data, error } = await supabase.rpc("log_search_page", { p_q: qPt, p_page: page, p_marketplace: marketplace });
    const r = data as { ok: boolean; reason?: string; log_id?: number } | null;
    if (!error && r && !r.ok)
      return NextResponse.json({ ok: false, code: "NEW_SEARCH", error: "Faz a pesquisa de novo para ver mais." } satisfies SearchResponse, { status: 409 });
    logId = r?.log_id ?? null;
  }

  // páginas seguintes (ou a mesma pesquisa com outros filtros): reutiliza a pesquisa em chinês da 1.ª página
  const fixedZh = page > 1 || repete ? signedZh : undefined;
  // espera pouco pelos títulos: os produtos aparecem logo e os títulos em PT chegam a seguir
  const { status, body: out, paidCalls } = filtro
    ? await runFilteredBlock(qPt, marketplace, sort, page, filtro, { fixedZh, maxPage, pro })
    : await runSearchBlock(qPt, marketplace, sort, page, count, fixedZh, 800);
  if (logId != null) {
    // custo real: ¥0,10 por chamada paga ao fornecedor (as que vieram da cache não custam nada)
    await supabase.rpc("finish_search", { p_log_id: logId, p_items: out.items?.length ?? 0, p_took_ms: out.tookMs ?? 0, p_q_zh: out.query ?? "", p_cost_cny: Math.round(paidCalls * 0.1 * 100) / 100 });
  }
  const quota = page === 1 && !repete ? await getQuota(supabase) : undefined;
  return NextResponse.json({ ...out, quota } as SearchResponse, { status, headers: { "cache-control": "no-store" } });
}
