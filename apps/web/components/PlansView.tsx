"use client";
import Link from "next/link";
import { PlanCards, acaoAssinatura, dataCurta, periodo, useAccount } from "./Account";
import { useEffect, useState } from "react";
import { useToast } from "./Toast";
import { AI_ENABLED } from "@/lib/features";
import { SocialButtons } from "./SocialLogin";

const FAQ: [string, string][] = [
  ["O que conta como pesquisa?", "Cada pesquisa nova, por texto ou por foto. Descer para ver mais produtos da mesma pesquisa não gasta nada."],
  ["Quando voltam as pesquisas?", "No Grátis, à segunda-feira (6 por semana). No Pro, todos os dias à meia-noite (10 por dia). Hora de Lisboa."],
  ["O que faz a IA do Pro?", (AI_ENABLED ? "" : "Chega em breve. ") + "Em cada produto vai estimar o preço final até tua casa (produto + frete HipoBuy + IVA) e analisar o anúncio: estado real, sinais de alerta e confiança no vendedor."],
  ["Preciso de conta?", "Sim, para pesquisar, abrir produtos ou ir para a HipoBuy. A conta é grátis e entras num clique com o Google ou o Discord."],
  ["Qual é a diferença para o Grátis?", "O Grátis chega para experimentar. O Pro é para quem compra com frequência: 10 pesquisas por dia, pesquisa por foto, todos os resultados de cada pesquisa, a loja completa de cada vendedor e filtros para encontrar vendedores de confiança."],
  ["Como passo para o Pro?", "Carrega em \"Assinar o Pro\" e pagas com cartão na página segura da Stripe. O Pro fica ativo logo a seguir."],
  ["A subscrição renova sozinha?", "Sim, todos os meses, até cancelares. 3 dias antes de cada renovação aparece um aviso aqui no site, com a data e o valor."],
  ["Como cancelo?", "Aqui nesta página, em \"A tua subscrição\" → \"Cancelar assinatura\". Não há mais cobranças e ficas com o Pro até ao fim do mês já pago."],
  ["E se me arrepender?", "Na primeira subscrição tens 14 dias para desistir e devolvemos o valor total. Vê os Termos."]
];

export function PlansView() {
  const { ready, user, quota } = useAccount();
  return (
    <>
      <PlanCards current={quota?.plan} large />

      <div className="mt-5 min-h-[52px]">
        {ready && !user && (
          <div className="mx-auto max-w-md">
            <SocialButtons next="/pesquisa" />
            <p className="mt-3 text-center text-xs text-faint">
              Preferes email? <Link href="/login?next=/planos" className="font-semibold text-brand-300">Entrar</Link> ou{" "}
              <Link href="/registo?next=/pesquisa" className="font-semibold text-brand-300">criar conta</Link>
            </p>
          </div>
        )}
        {ready && user && quota && (
          <p className="card px-4 py-3 text-sm text-muted">
            {quota.is_admin
              ? "Conta de administrador: pesquisas sem limite."
              : `Estás no plano ${quota.plan_name}: restam ${quota.remaining} de ${quota.limit} pesquisas ${periodo(quota)}.`}
          </p>
        )}
      </div>

      <SubscriptionPanel />

      <h2 className="mt-12 font-display text-xl font-extrabold uppercase text-ink">Perguntas frequentes</h2>
      <dl className="mt-4 divide-y divide-line rounded-xl border border-line">
        {FAQ.map(([q, a]) => (
          <div key={q} className="p-4">
            <dt className="font-semibold text-ink">{q}</dt>
            <dd className="mt-1 text-sm text-muted">{a}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

/** "A tua subscrição": renovação, cancelar / retomar, gerir cartão. */
function SubscriptionPanel() {
  const { user, sub, refresh } = useAccount();
  const toast = useToast();
  const [confirmar, setConfirmar] = useState(false);
  const [aGuardar, setAGuardar] = useState(false);

  // regresso da Stripe depois de pagar
  useEffect(() => {
    if (typeof window === "undefined" || !new URLSearchParams(window.location.search).has("assinatura")) return;
    toast("Pagamento recebido. Bem-vindo ao Pro!");
    const t = setTimeout(refresh, 2500); // o aviso da Stripe pode chegar uns segundos depois
    window.history.replaceState(null, "", "/planos");
    return () => clearTimeout(t);
  }, [refresh, toast]);

  if (!user || !sub || sub.status === "canceled" || sub.status === "incomplete_expired") return null;

  async function fazer(acao: "cancelar" | "retomar" | "gerir") {
    setAGuardar(true);
    const j = await acaoAssinatura(acao);
    if (j.url) return; // vai para o portal da Stripe
    setAGuardar(false);
    setConfirmar(false);
    if (!j.ok) return toast(j.error || "Não foi possível. Tenta de novo.", "err");
    toast(acao === "cancelar" ? "Subscrição cancelada. Não há mais cobranças." : "Subscrição retomada.");
    refresh();
  }

  const data = dataCurta(sub.renews_at);
  const dentroDesistencia = sub.first_paid_at && Date.now() - new Date(sub.first_paid_at).getTime() < 14 * 86400000;
  return (
    <section id="subscricao" aria-labelledby="subscricao-t" className="card mt-6 scroll-mt-24 p-5">
      <h2 id="subscricao-t" className="font-display text-lg font-bold text-ink">A tua subscrição</h2>
      {sub.status === "past_due" ? (
        <p className="mt-2 text-sm text-rose-200">O último pagamento falhou. Atualiza o cartão para manteres o Pro.</p>
      ) : sub.cancel_at_period_end ? (
        <p className="mt-2 text-sm text-muted">Cancelada. Tens o Pro até <strong className="text-ink">{data}</strong> e depois passas para o Grátis. Não há mais cobranças.</p>
      ) : (
        <p className="mt-2 text-sm text-muted">Pro ativo. Renova automaticamente a <strong className="text-ink">{data}</strong> por 19,90 €. Avisamos-te 3 dias antes.</p>
      )}
      {dentroDesistencia && !sub.cancel_at_period_end && (
        <p className="mt-2 text-xs text-faint">Ainda estás nos 14 dias de desistência: se cancelares e pedires por email, devolvemos o valor total.</p>
      )}

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        {sub.cancel_at_period_end ? (
          <button type="button" disabled={aGuardar} onClick={() => fazer("retomar")} className="btn btn-primary py-2.5">Retomar assinatura</button>
        ) : (
          <button type="button" disabled={aGuardar} onClick={() => setConfirmar(true)} className="btn btn-ghost py-2.5">Cancelar assinatura</button>
        )}
        <button type="button" disabled={aGuardar} onClick={() => fazer("gerir")} className="btn btn-ghost py-2.5">Cartão e faturas</button>
      </div>

      {confirmar && (
        <div role="alertdialog" aria-labelledby="cancelar-t" className="mt-4 rounded-xl border border-line bg-surface2/60 p-4">
          <p id="cancelar-t" className="font-semibold text-ink">Cancelar a subscrição Pro?</p>
          <p className="mt-1 text-sm text-muted">Não voltas a ser cobrado. Continuas com o Pro até {data}.</p>
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={aGuardar} onClick={() => fazer("cancelar")} className="btn bg-rose-600 py-2 text-white hover:bg-rose-500">{aGuardar ? "A cancelar…" : "Sim, cancelar"}</button>
            <button type="button" onClick={() => setConfirmar(false)} className="btn btn-ghost py-2">Manter o Pro</button>
          </div>
        </div>
      )}
    </section>
  );
}
