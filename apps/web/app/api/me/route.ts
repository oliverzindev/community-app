import { NextResponse } from "next/server";
import { currentUser, getQuota, recentSearches } from "@/lib/server/account";
import { billingReady } from "@/lib/server/stripe";

/** Estado da conta para o site: sessão e pesquisas que faltam este mês. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const { supabase, user } = await currentUser();
  const billing = billingReady();
  if (!supabase || !user) return NextResponse.json({ user: null, quota: null, billing }, { headers: { "cache-control": "private, no-store" } });
  const [quota, recent, perfil] = await Promise.all([
    getQuota(supabase),
    recentSearches(supabase),
    // colunas da subscrição (se a migração da Stripe ainda não correu, vem erro → sem subscrição)
    supabase.from("profiles").select("subscription_status, plan_renews_at, cancel_at_period_end, first_paid_at").eq("user_id", user.id).maybeSingle()
  ]);
  const p = perfil.error ? null : perfil.data;
  const sub = p?.subscription_status
    ? { status: p.subscription_status, renews_at: p.plan_renews_at, cancel_at_period_end: !!p.cancel_at_period_end, first_paid_at: p.first_paid_at }
    : null;
  return NextResponse.json(
    { user: { id: user.id, email: user.email, confirmed: Boolean(user.email_confirmed_at) }, quota, recent, sub, billing },
    { headers: { "cache-control": "private, no-store" } }
  );
}
