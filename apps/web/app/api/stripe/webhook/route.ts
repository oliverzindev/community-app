import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { billingReady, stripe, syncSubscription } from "@/lib/server/stripe";

/**
 * Avisos da Stripe (assinatura paga, renovada, cancelada, pagamento falhado).
 * Só aceita pedidos assinados com STRIPE_WEBHOOK_SECRET. É daqui que o Pro liga e desliga.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!billingReady()) return NextResponse.json({ ok: false }, { status: 503 });
  const sig = req.headers.get("stripe-signature") || "";
  const body = await req.text();
  let ev: Stripe.Event;
  try {
    ev = stripe().webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET || "");
  } catch {
    return NextResponse.json({ ok: false, error: "assinatura inválida" }, { status: 400 });
  }

  try {
    switch (ev.type) {
      case "checkout.session.completed": {
        const s = ev.data.object as Stripe.Checkout.Session;
        if (s.mode === "subscription" && s.subscription) {
          const sub = await stripe().subscriptions.retrieve(typeof s.subscription === "string" ? s.subscription : s.subscription.id);
          await syncSubscription(sub, s.client_reference_id || (s.metadata?.user_id as string | undefined));
        }
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
      case "customer.subscription.paused":
      case "customer.subscription.resumed":
        await syncSubscription(ev.data.object as Stripe.Subscription);
        break;
      default:
        break; // os restantes avisos não mudam o plano
    }
  } catch (e) {
    console.error("webhook", ev.type, e);
    return NextResponse.json({ ok: false }, { status: 500 }); // a Stripe volta a tentar
  }
  return NextResponse.json({ ok: true });
}
