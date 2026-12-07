/*
 * Detalhe de um anúncio do Xianyu SEM login, pelo proxy JustOneAPI.
 * A extensão (goofish-nologin.js) chama isto quando a API de telemóvel do
 * próprio Goofish é bloqueada no IP do utilizador (anti-robô). Devolve os
 * blocos nativos (itemDO, sellerDO, trackParams…) para a página se desenhar.
 *
 * CORS aberto (GET) para a extensão poder chamar a partir de goofish.com.
 */
import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { detailXianyuJoa, joaConfigured } from "@/lib/server/justoneapi";
import { createClient } from "@/lib/supabase/server";
import { dentroDoLimite, ipHash, MUITOS_PEDIDOS } from "@/lib/server/rate-limit";

// o mesmo anúncio pedido várias vezes só é pago uma vez em 12 h
const detalheEmCache = (id: string) => unstable_cache(() => detailXianyuJoa(id), ["ext-detalhe-v1", id], { revalidate: 12 * 3600 })();

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "content-type"
};

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!/^\d{6,}$/.test(id)) {
    return NextResponse.json({ ok: false, error: "id inválido" }, { status: 400, headers: CORS });
  }
  if (!joaConfigured()) {
    return NextResponse.json({ ok: false, code: "NO_TOKEN", error: "detalhe não ligado" }, { status: 503, headers: CORS });
  }
  // rota aberta (a extensão chama sem conta): limite por IP
  if (!(await dentroDoLimite(await createClient(), "extensao", { ip: ipHash(req) })))
    return NextResponse.json({ ok: false, code: "RATE_LIMIT", error: MUITOS_PEDIDOS }, { status: 429, headers: CORS });
  try {
    const data = await detalheEmCache(id);
    return NextResponse.json({ ok: true, data }, { headers: { ...CORS, "cache-control": "no-store" } });
  } catch (e: any) {
    const code = e?.code || "UNKNOWN";
    const status = code === "TIMEOUT" ? 504 : code === "QUOTA" ? 402 : 502;
    return NextResponse.json({ ok: false, code, error: e?.message || "Erro" }, { status, headers: CORS });
  }
}
