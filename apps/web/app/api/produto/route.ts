/*
 * GET /api/produto?id=<itemId>&m=xianyu
 * Detalhe completo de um anúncio, já traduzido para PT, para a janela de
 * especificações do site. Só o Xianyu tem detalhe nesta fase.
 */
import { NextResponse } from "next/server";
import type { ProductDetailResponse } from "@community/shared";
import { joaConfigured } from "@/lib/server/justoneapi";
import { getXianyuDetail } from "@/lib/server/product-detail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

function json(body: ProductDetailResponse, status = 200, cache = "no-store") {
  return NextResponse.json(body, { status, headers: { "cache-control": cache } });
}

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const id = sp.get("id") || "";
  const m = sp.get("m") || "xianyu";
  if (!/^\d{6,}$/.test(id)) return json({ ok: false, code: "BAD_ID", error: "Identificador de produto inválido." }, 400);
  if (m !== "xianyu") return json({ ok: false, code: "UNSUPPORTED", error: "Detalhe disponível só para o Xianyu, por agora." }, 400);
  if (!joaConfigured()) return json({ ok: false, code: "NO_TOKEN", error: "O detalhe do produto não está ligado neste ambiente." }, 503);

  try {
    const item = await getXianyuDetail(id);
    // 10 min no CDN: o mesmo anúncio aberto por várias pessoas só é pago uma vez
    return json({ ok: true, item }, 200, "public, s-maxage=600, stale-while-revalidate=1800");
  } catch (e: any) {
    const code = e?.code || "UNKNOWN";
    const status = code === "TIMEOUT" ? 504 : code === "QUOTA" ? 402 : 502;
    const error =
      code === "QUOTA"
        ? "O serviço de detalhe atingiu o limite. Tenta mais tarde."
        : code === "TIMEOUT"
          ? "O Xianyu demorou demasiado a responder. Tenta de novo."
          : "Não foi possível carregar o detalhe deste anúncio.";
    return json({ ok: false, code, error }, status);
  }
}
