import { NextResponse } from "next/server";
import { currentUser } from "@/lib/server/account";

/** Métricas do painel. A base de dados recusa quem não for admin (is_admin() dentro da função). */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return NextResponse.json({ ok: false }, { status: 404 });
  const { data, error } = await supabase.rpc("admin_stats");
  if (error) return NextResponse.json({ ok: false }, { status: 404 }); // não revela que o painel existe
  return NextResponse.json({ ok: true, stats: data }, { headers: { "cache-control": "private, no-store" } });
}
