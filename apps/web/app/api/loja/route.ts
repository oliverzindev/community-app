/*
 * GET /api/loja?user=<userId> | ?item=<itemId>   → começa a ler a loja do vendedor (só Pro)
 * GET /api/loja?run=<token>                         → continua a leitura (o site chama até acabar)
 * Ler uma loja no Xianyu pode levar mais de 1 minuto na primeira vez, por isso é feito por passos:
 * cada pedido espera no máximo ~45 s e devolve "PENDING" com um token assinado para continuar.
 */
import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { currentUser, userIsPro } from "@/lib/server/account";
import { dentroDoLimite, MUITOS_PEDIDOS } from "@/lib/server/rate-limit";
import { getXianyuDetail } from "@/lib/server/product-detail";
import { continueStore, startStore, storeConfigured, storeUrl, type StoreStep } from "@/lib/server/seller-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });

// token = base64url(json{run,user,seller,nick,exp}).assinatura (só serve a quem o pediu e por 10 min)
const key = () => `cr-loja|${process.env.APIFY_TOKEN || ""}`;
const b64 = (s: string) => Buffer.from(s).toString("base64url");
function sign(data: object): string {
  const body = b64(JSON.stringify(data));
  return `${body}.${createHmac("sha256", key()).update(body).digest("base64url")}`;
}
function verify(token: string): any | null {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const good = createHmac("sha256", key()).update(body).digest("base64url");
  if (good.length !== sig.length || !timingSafeEqual(Buffer.from(good), Buffer.from(sig))) return null;
  try {
    const d = JSON.parse(Buffer.from(body, "base64url").toString());
    return d.exp > Date.now() ? d : null;
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return json({ ok: false, code: "AUTH_REQUIRED", error: "Entra na tua conta." }, 401);
  if (!(await userIsPro(supabase))) return json({ ok: false, code: "PRO_REQUIRED", error: "A loja do vendedor é do plano Pro." }, 403);

  let userId = sp.get("user") || "";
  const item = sp.get("item") || "";
  const runTok = sp.get("run") || "";
  // só conta lojas novas (continuar a ler a mesma loja não conta)
  if (!runTok && !(await dentroDoLimite(supabase, "loja", { uid: user.id }))) return json({ ok: false, code: "RATE_LIMIT", error: MUITOS_PEDIDOS }, 429);
  let seller: { nick?: string; avatar?: string; userId?: string } = {};
  let step: StoreStep;

  const responder = (s: StoreStep) =>
    s.done
      ? json({ ok: true, userId, url: storeUrl(userId), seller, items: s.items })
      : json({ ok: false, code: "PENDING", run: sign({ run: s.runId, u: user.id, seller: userId, nick: seller.nick, exp: Date.now() + 10 * 60_000 }), userId, url: storeUrl(userId), seller }, 202);

  const falhou = (e: unknown) => {
    const code = (e as any)?.code || "STORE_FAILED";
    console.error("loja", code, (e as any)?.detail || (e as Error)?.message);
    return json({ ok: false, code, error: (e as Error)?.message || "Não foi possível abrir a loja.", detail: (e as any)?.detail || code, userId, url: userId ? storeUrl(userId) : undefined, seller }, 502);
  };

  if (runTok) {
    const d = verify(runTok);
    if (!d || d.u !== user.id) return json({ ok: false, code: "BAD_RUN", error: "Pedido expirado. Abre a loja de novo." }, 400);
    userId = d.seller;
    seller = { nick: d.nick, userId };
    try {
      step = await continueStore(d.run, userId, d.nick);
    } catch (e) {
      return falhou(e);
    }
    return responder(step);
  }

  if (userId && !/^\d{1,20}$/.test(userId)) return json({ ok: false, code: "BAD_ID", error: "Vendedor inválido." }, 400);
  if (!userId && !/^\d{6,}$/.test(item)) return json({ ok: false, code: "BAD_ID", error: "Indica o vendedor ou um anúncio dele." }, 400);
  if (!userId) {
    try {
      const d = await getXianyuDetail(item);
      seller = { nick: d.seller?.nick, avatar: d.seller?.avatar, userId: d.seller?.userId };
      userId = d.seller?.userId || "";
    } catch (e) {
      return json({ ok: false, code: "DETAIL_FAILED", error: "Não foi possível identificar o vendedor deste anúncio.", detail: (e as any)?.code || (e as Error)?.message }, 502);
    }
    if (!userId) return json({ ok: false, code: "NO_SELLER", error: "Este anúncio não indica o vendedor." }, 404);
  }
  if (!storeConfigured()) return json({ ok: false, code: "NO_TOKEN", error: "A lista da loja ainda não está ligada.", userId, url: storeUrl(userId), seller }, 503);
  try {
    step = await startStore(userId, seller.nick);
  } catch (e) {
    return falhou(e);
  }
  return responder(step);
}
