/*
 * ROTA TEMPORÁRIA DE INSPEÇÃO — remover depois de confirmar o formato do JustOneAPI.
 * Protegida por ?k=<segredo>. Devolve o JSON cru dos endpoints do JustOneAPI.
 *   /api/_probe?k=cr-probe-9f3a&what=search&kw=iphone&page=1
 *   /api/_probe?k=cr-probe-9f3a&what=detail&id=123456
 */
import { NextResponse } from "next/server";
import { searchRaw, detailRaw } from "@/lib/server/justoneapi";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const SECRET = "cr-probe-9f3a";

export async function GET(req: Request) {
  const u = new URL(req.url);
  if (u.searchParams.get("k") !== SECRET) return NextResponse.json({ error: "no" }, { status: 404 });
  const what = u.searchParams.get("what") || "search";
  try {
    if (what === "detail") {
      const id = u.searchParams.get("id") || "";
      const data = await detailRaw(id);
      return NextResponse.json({ ok: true, what, data });
    }
    const kw = u.searchParams.get("kw") || "iphone";
    const page = Number(u.searchParams.get("page") || "1");
    const data = await searchRaw(kw, page);
    return NextResponse.json({ ok: true, what, data });
  } catch (e: any) {
    return NextResponse.json({ ok: false, code: e?.code, error: e?.message }, { status: 502 });
  }
}
