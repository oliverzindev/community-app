import { NextResponse } from "next/server";
import { runSearchBlock } from "@/lib/server/search";
import { isFeedTerm } from "@/lib/feed-terms";

/**
 * Feed "Para ti" da página inicial: GET /api/feed?q=termo&page=1.
 * Igual à pesquisa (Xianyu, relevância), mas a resposta fica em cache na CDN da Vercel
 * durante 30 min (e serve a versão antiga até 6 h enquanto atualiza). Assim, muita gente a
 * ver os mesmos termos não gasta um pedido pago à API por visita.
 */
export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") || "").trim().toLowerCase().slice(0, 60);
  const page = Math.max(1, Math.min(3, Math.round(Number(url.searchParams.get("page")) || 1)));
  if (q.length < 2) return NextResponse.json({ ok: false, error: "Termo em falta." }, { status: 400 });
  // só os termos do feed: sem isto, o feed público servia de pesquisa grátis sem conta
  if (!isFeedTerm(q)) return NextResponse.json({ ok: false, error: "Termo fora do feed." }, { status: 403 });
  // runSearchBlock guarda cada página na cache de dados (6 h): mesmo com o URL alterado
  // (?x=1 salta a cache da CDN), o mesmo termo não volta a ser pago
  const { status, body } = await runSearchBlock(q, "xianyu", "relevance", page, 1, undefined, 8000);
  // títulos por traduzir: não guarda na CDN (senão ficavam horas em chinês)
  const cache = body.ok && body.items?.length && !body.pendingTitles ? "public, max-age=600, s-maxage=21600, stale-while-revalidate=86400" : body.ok ? "public, max-age=30, s-maxage=60" : "no-store";
  return NextResponse.json(body, { status, headers: { "cache-control": cache } });
}
