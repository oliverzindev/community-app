import { NextResponse } from "next/server";
import { currentUser } from "@/lib/server/account";
import { billingReady, PRICE_PRO, siteUrl, stripe, syncSubscription } from "@/lib/server/stripe";

/**
 * A subscrição Pro de quem está com sessão.
 * POST { acao: "assinar" }  → link para a página de pagamento da Stripe
 * POST { acao: "cancelar" } → cancela no fim do mês pago (sem mais cobranças)
 * POST { acao: "retomar" }  → desfaz o cancelamento antes do fim do mês
 * POST { acao: "gerir" }    → portal da Stripe (cartão, faturas)
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const H = { "cache-control": "private, no-store" };
const json = (b: unknown, status = 200) => NextResponse.json(b, { status, headers: H });

const AVISO = "A subscrição renova-se todos os meses até a cancelares; avisamos 3 dias antes de cada renovação. Na primeira subscrição tens 14 dias para desistir com reembolso.";

export async function POST(req: Request) {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return json({ ok: false, code: "AUTH_REQUIRED", error: "Entra na tua conta." }, 401);
  if (!billingReady()) return json({ ok: false, code: "EM_BREVE", error: "Os pagamentos chegam em breve." }, 503);

  const { acao } = (await req.json().catch(() => ({}))) as { acao?: string };
  const { data: perfil } = await supabase
    .from("profiles")
    .select("plan, stripe_customer_id, stripe_subscription_id, subscription_status, first_paid_at")
    .eq("user_id", user.id)
    .single();
  const base = siteUrl(req);

  try {
    if (acao === "assinar") {
      if (perfil?.plan === "pro" && ["active", "trialing", "past_due"].includes(perfil?.subscription_status || ""))
        return json({ ok: false, error: "Já tens o Pro ativo." }, 409);
      const s = await stripe().checkout.sessions.create({
        mode: "subscription",
        line_items: [{ price: PRICE_PRO, quantity: 1 }],
        ...(perfil?.stripe_customer_id ? { customer: perfil.stripe_customer_id } : { customer_email: user.email || undefined }),
        client_reference_id: user.id,
        metadata: { user_id: user.id },
        subscription_data: { metadata: { user_id: user.id } },
        allow_promotion_codes: true,
        locale: "pt",
        // A caixa "Aceito os Termos" da Stripe exige o link dos Termos nos dados públicos da conta Stripe,
        // que é partilhada com outros negócios do titular. Por isso, por defeito, o aviso vai junto ao botão
        // de pagar (com o link para os Termos do site). STRIPE_TOS_CONSENT=1 liga a caixa da Stripe.
        ...(process.env.STRIPE_TOS_CONSENT === "1"
          ? {
              consent_collection: { terms_of_service: "required" as const },
              custom_text: { terms_of_service_acceptance: { message: `Aceito os [Termos](${base}/termos). ${AVISO}` } }
            }
          : { custom_text: { submit: { message: `Ao subscrever aceitas os [Termos de utilização](${base}/termos) e a [Política de privacidade](${base}/privacidade). ${AVISO}` } } }),
        success_url: `${base}/planos?assinatura=ok`,
        cancel_url: `${base}/planos`
      });
      return json({ ok: true, url: s.url });
    }

    if (acao === "cancelar" || acao === "retomar") {
      if (!perfil?.stripe_subscription_id) return json({ ok: false, error: "Não tens uma subscrição ativa." }, 404);
      const sub = await stripe().subscriptions.update(perfil.stripe_subscription_id, { cancel_at_period_end: acao === "cancelar" });
      if (sub.metadata?.user_id && sub.metadata.user_id !== user.id) return json({ ok: false, error: "Subscrição de outra conta." }, 403);
      await syncSubscription(sub, user.id);
      return json({ ok: true });
    }

    if (acao === "gerir") {
      if (!perfil?.stripe_customer_id) return json({ ok: false, error: "Ainda não tens pagamentos." }, 404);
      const p = await stripe().billingPortal.sessions.create({ customer: perfil.stripe_customer_id, return_url: `${base}/planos`, locale: "pt" });
      return json({ ok: true, url: p.url });
    }
  } catch (e) {
    console.error("assinatura", acao, e);
    return json({ ok: false, error: "A Stripe não respondeu. Tenta de novo daqui a pouco." }, 502);
  }
  return json({ ok: false, error: "Ação desconhecida." }, 400);
}
