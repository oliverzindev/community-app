/*
 * GET /api/produto?id=<itemId>  →  ProductDetailResponse
 * Detalhe normalizado e traduzido para a janela de especificações do site.
 * (A rota /api/xianyu-detalhe continua a servir os blocos crus à extensão.)
 */
import { NextResponse } from "next/server";
import type { ProductDetailResponse } from "@community/shared";
import { joaConfigured } from "@/lib/server/justoneapi";
import { getProductDetail } from "@/lib/server/product-detail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const MESSAGES: Record<string, string> = {
  NO_TOKEN: "Os detalhes ainda não estão ligados neste ambiente.",
  QUOTA: "Os créditos do fornecedor de dados acabaram. Tenta mais tarde.",
  TIMEOUT: "O Xianyu demorou demasiado a responder. Tenta de novo.",
  PROVIDER: "Este anúncio não está disponível (pode ter sido vendido ou removido)."
};

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!/^\d{6,}$/.test(id)) {
    return NextResponse.json<ProductDetailResponse>({ ok: false, code: "BAD_ID", error: "Identificador de produto inválido." }, { status: 400 });
  }
  if (!joaConfigured()) {
    return NextResponse.json<ProductDetailResponse>({ ok: false, code: "NO_TOKEN", error: MESSAGES.NO_TOKEN }, { status: 503 });
  }
  try {
    const { item, cached } = await getProductDetail(id);
    return NextResponse.json<ProductDetailResponse>(
      { ok: true, item, cached },
      // a CDN do Vercel guarda 30 min: o mesmo anúncio aberto por várias pessoas só custa um pedido
      { headers: { "cache-control": "public, s-maxage=1800, stale-while-revalidate=600" } }
    );
  } catch (e: any) {
    const code = e?.code || "UNKNOWN";
    const status = code === "TIMEOUT" ? 504 : code === "QUOTA" ? 402 : 502;
    return NextResponse.json<ProductDetailResponse>({ ok: false, code, error: MESSAGES[code] || "Não foi possível abrir os detalhes." }, { status });
  }
}
