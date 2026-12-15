import "server-only";
import Stripe from "stripe";
import { createClient as createSb } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/supabase/config";

/**
 * Pagamentos do Pro pela Stripe. Tudo desligado até haver, no Vercel:
 * STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, STRIPE_PRICE_PRO e SUPABASE_SERVICE_ROLE_KEY,
 * e os dados do titular preenchidos em lib/legal.ts.
 */
const KEY = process.env.STRIPE_SECRET_KEY || "";
export const PRICE_PRO = process.env.STRIPE_PRICE_PRO || "";
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

// Decisão dos donos (4 dez 2026): os pagamentos ligam só com as chaves, sem exigir NIF/morada em lib/legal.ts.
export const billingReady = () => Boolean(KEY && PRICE_PRO && SERVICE && process.env.STRIPE_WEBHOOK_SECRET);

let _stripe: Stripe | null = null;
export function stripe(): Stripe {
  if (!_stripe) _stripe = new Stripe(KEY, { appInfo: { name: "Community Rep" } });
  return _stripe;
}

/** Cliente com a chave service_role: SÓ para o webhook e para gravar o estado da subscrição. */
export function adminDb() {
  return createSb(SUPABASE_URL, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Fim do período pago (a API nova da Stripe põe-no nos itens da subscrição). */
export function periodEnd(sub: Stripe.Subscription): string | null {
  const s = sub as unknown as { current_period_end?: number; items?: { data?: { current_period_end?: number }[] } };
  const t = s.items?.data?.[0]?.current_period_end ?? s.current_period_end;
  return t ? new Date(t * 1000).toISOString() : null;
}

/** Grava na base de dados o estado de uma subscrição (liga/desliga o Pro). */
export async function syncSubscription(sub: Stripe.Subscription, userHint?: string | null) {
  const user = (sub.metadata?.user_id as string | undefined) || userHint;
  if (!user) throw new Error("subscrição sem user_id");
  const customer = typeof sub.customer === "string" ? sub.customer : sub.customer?.id ?? null;
  const { error } = await adminDb().rpc("stripe_sync", {
    p_user: user,
    p_customer: customer,
    p_sub: sub.id,
    p_status: sub.status,
    p_period_end: periodEnd(sub),
    p_cancel: Boolean(sub.cancel_at_period_end)
  });
  if (error) throw new Error(`stripe_sync: ${error.message}`);
}

// o endereço onde a pessoa está (assim o regresso da Stripe funciona mesmo sem domínio próprio)
export const siteUrl = (req: Request) => new URL(req.url).origin || process.env.NEXT_PUBLIC_SITE_URL || "";
