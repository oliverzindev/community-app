import { NextResponse } from "next/server";
import { currentUser } from "@/lib/server/account";

/** Muda o plano de uma conta (só admins; verificado na base de dados). */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return NextResponse.json({ ok: false }, { status: 404 });
  let body: any = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Pedido inválido." }, { status: 400 });
  }
  const id = String(body.user || "");
  const plan = String(body.plan || "");
  if (!/^[0-9a-f-]{36}$/i.test(id) || !["free", "pro"].includes(plan)) return NextResponse.json({ ok: false, error: "Pedido inválido." }, { status: 400 });
  const { error } = await supabase.rpc("admin_set_plan", { p_user: id, p_plan: plan });
  if (error) return NextResponse.json({ ok: false }, { status: 404 });
  return NextResponse.json({ ok: true });
}
