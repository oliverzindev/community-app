/*
 * GET /api/ia/produto?id=<itemId>
 * Funções de IA do plano Pro para um anúncio do Xianyu: análise de risco e preço final até Portugal.
 * Só para contas Pro (ou admin) — verificado aqui, no servidor.
 */
import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { dentroDoLimite, MUITOS_PEDIDOS } from "@/lib/server/rate-limit";
import { currentUser, userIsPro } from "@/lib/server/account";
import { AI_ENABLED } from "@/lib/features";
import { getXianyuDetail } from "@/lib/server/product-detail";
import { aiForProduct } from "@/lib/server/ai-product";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// a mesma análise serve toda a gente durante 1 dia: um anúncio aberto por 10 pessoas gasta 1 pedido ao Gemini
const iaEmCache = (id: string) =>
  unstable_cache(
    async () => {
      const r = await aiForProduct(await getXianyuDetail(id));
      if (!r.analysis) throw Object.assign(new Error(r.aiError || "sem resposta"), { aiError: r.aiError, partial: r });
      return r;
    },
    ["ia-produto-v1", id],
    { revalidate: 86400 }
  )();

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });

export async function GET(req: Request) {
  // IA em breve: não chama o Gemini (nem gasta API) enquanto estiver desligada
  if (!AI_ENABLED) return json({ ok: false, code: "EM_BREVE", error: "A IA chega em breve." }, 503);
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!/^\d{6,}$/.test(id)) return json({ ok: false, code: "BAD_ID", error: "Identificador de produto inválido." }, 400);
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return json({ ok: false, code: "AUTH_REQUIRED", error: "Entra na tua conta." }, 401);
  if (!(await userIsPro(supabase))) return json({ ok: false, code: "PRO_REQUIRED", error: "As funções de IA são do plano Pro." }, 403);
  if (!(await dentroDoLimite(supabase, "ia", { uid: user.id }))) return json({ ok: false, code: "RATE_LIMIT", error: MUITOS_PEDIDOS }, 429);
  try {
    return json({ ok: true, ...(await iaEmCache(id)) });
  } catch (e: any) {
    // limite grátis do Gemini esgotado (429): avisa com clareza, e mostra o preço final se já houver
    const quota = /429|quota|RESOURCE_EXHAUSTED/i.test(String(e?.aiError || e?.message || ""));
    if (e?.partial?.cost) return json({ ok: true, ...e.partial });
    if (quota) return json({ ok: false, code: "AI_QUOTA", error: "A IA chegou ao limite de hoje. Volta a estar disponível amanhã." }, 503);
    if (e?.partial) return json({ ok: false, code: "AI_FAILED", error: "A IA não conseguiu analisar este anúncio agora. Tenta de novo." }, 502);
    return json({ ok: false, code: "DETAIL_FAILED", error: "Não foi possível carregar este anúncio." }, 502);
  }
}
