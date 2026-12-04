import { NextResponse } from "next/server";
import { currentUser } from "@/lib/server/account";
import { dentroDoLimite, MUITOS_PEDIDOS } from "@/lib/server/rate-limit";
import { cachedTitles } from "@/lib/server/search";

/** Traduz títulos que a pesquisa devolveu ainda em chinês (quando a tradução demorou). Só com conta. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(req: Request) {
  const { supabase, user } = await currentUser();
  if (!user) return NextResponse.json({ ok: false, code: "AUTH_REQUIRED" }, { status: 401 });
  if (!(await dentroDoLimite(supabase, "titulos", { uid: user.id }))) return NextResponse.json({ ok: false, code: "RATE_LIMIT", error: MUITOS_PEDIDOS }, { status: 429 });
  const body = await req.json().catch(() => ({}));
  const titles: string[] = (Array.isArray(body?.titles) ? body.titles : []).filter((t: unknown) => typeof t === "string" && t.length <= 300).slice(0, 90);
  if (!titles.length) return NextResponse.json({ ok: true, map: {} });
  const map = await cachedTitles(titles);
  return NextResponse.json({ ok: true, map }, { headers: { "cache-control": "private, no-store" } });
}
