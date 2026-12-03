/*
 * GET /api/ia/produto?id=<itemId>
 * Funções de IA do plano Pro para um anúncio do Xianyu: análise de risco e preço final até Portugal.
 * Só para contas Pro (ou admin) — verificado aqui, no servidor.
 */
import { NextResponse } from "next/server";
import { currentUser, userIsPro } from "@/lib/server/account";
import { AI_ENABLED } from "@/lib/features";
import { getXianyuDetail } from "@/lib/server/product-detail";
import { aiForProduct } from "@/lib/server/ai-product";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });

export async function GET(req: Request) {
  // IA em breve: não chama o Gemini (nem gasta API) enquanto estiver desligada
  if (!AI_ENABLED) return json({ ok: false, code: "EM_BREVE", error: "A IA chega em breve." }, 503);
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!/^\d{6,}$/.test(id)) return json({ ok: false, code: "BAD_ID", error: "Identificador de produto inválido." }, 400);
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return json({ ok: false, code: "AUTH_REQUIRED", error: "Entra na tua conta." }, 401);
  if (!(await userIsPro(supabase))) return json({ ok: false, code: "PRO_REQUIRED", error: "As funções de IA são do plano Pro." }, 403);
  try {
    const item = await getXianyuDetail(id);
    const r = await aiForProduct(item);
    if (!r.analysis && !r.cost) return json({ ok: false, code: "AI_FAILED", error: "A IA não conseguiu analisar este anúncio agora. Tenta de novo." }, 502);
    return json({ ok: true, ...r });
  } catch {
    return json({ ok: false, code: "DETAIL_FAILED", error: "Não foi possível carregar este anúncio." }, 502);
  }
}
