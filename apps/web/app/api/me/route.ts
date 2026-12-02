import { NextResponse } from "next/server";
import { currentUser, getQuota, recentSearches } from "@/lib/server/account";

/** Estado da conta para o site: sessão e pesquisas que faltam este mês. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return NextResponse.json({ user: null, quota: null }, { headers: { "cache-control": "private, no-store" } });
  const [quota, recent] = await Promise.all([getQuota(supabase), recentSearches(supabase)]);
  return NextResponse.json(
    { user: { id: user.id, email: user.email, confirmed: Boolean(user.email_confirmed_at) }, quota, recent },
    { headers: { "cache-control": "private, no-store" } }
  );
}
