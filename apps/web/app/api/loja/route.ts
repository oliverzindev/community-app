/*
 * GET /api/loja?user=<userId>  ou  /api/loja?item=<itemId>
 * Produtos à venda na loja de um vendedor do Xianyu. Só Pro (verificado aqui).
 * Com ?item= descobre o vendedor pelo detalhe do anúncio (a pesquisa só traz um id cifrado).
 */
import { NextResponse } from "next/server";
import { currentUser, userIsPro } from "@/lib/server/account";
import { getXianyuDetail } from "@/lib/server/product-detail";
import { sellerStore, storeConfigured, storeUrl } from "@/lib/server/seller-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  let userId = sp.get("user") || "";
  const item = sp.get("item") || "";
  if (userId && !/^\d{1,20}$/.test(userId)) return json({ ok: false, code: "BAD_ID", error: "Vendedor inválido." }, 400);
  if (!userId && !/^\d{6,}$/.test(item)) return json({ ok: false, code: "BAD_ID", error: "Indica o vendedor ou um anúncio dele." }, 400);

  const { supabase, user } = await currentUser();
  if (!supabase || !user) return json({ ok: false, code: "AUTH_REQUIRED", error: "Entra na tua conta." }, 401);
  if (!(await userIsPro(supabase))) return json({ ok: false, code: "PRO_REQUIRED", error: "A loja do vendedor é do plano Pro." }, 403);

  let seller: { nick?: string; avatar?: string; userId?: string } = {};
  if (!userId) {
    try {
      const d = await getXianyuDetail(item);
      seller = { nick: d.seller?.nick, avatar: d.seller?.avatar, userId: d.seller?.userId };
      userId = d.seller?.userId || "";
    } catch {
      return json({ ok: false, code: "DETAIL_FAILED", error: "Não foi possível identificar o vendedor." }, 502);
    }
    if (!userId) return json({ ok: false, code: "NO_SELLER", error: "Este anúncio não indica o vendedor." }, 404);
  }
  const url = storeUrl(userId);
  if (!storeConfigured()) return json({ ok: false, code: "NO_TOKEN", error: "A lista da loja ainda não está ligada.", userId, url, seller }, 503);
  try {
    const items = await sellerStore(userId, seller.nick);
    return json({ ok: true, userId, url, seller, items });
  } catch (e) {
    const code = (e as any)?.code || "STORE_FAILED";
    return json({ ok: false, code, error: (e as Error).message || "Não foi possível abrir a loja.", userId, url, seller }, 502);
  }
}
