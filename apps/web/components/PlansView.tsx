"use client";
import Link from "next/link";
import { PlanCards, periodo, useAccount } from "./Account";
import { AI_ENABLED } from "@/lib/features";
import { SocialButtons } from "./SocialLogin";

const FAQ: [string, string][] = [
  ["O que conta como pesquisa?", "Cada pesquisa nova, por texto ou por foto. Descer para ver mais produtos da mesma pesquisa não gasta nada."],
  ["Quando voltam as pesquisas?", "No Grátis, à segunda-feira (6 por semana). No Pro, todos os dias à meia-noite (10 por dia). Hora de Lisboa."],
  ["O que faz a IA do Pro?", (AI_ENABLED ? "" : "Chega em breve. ") + "Em cada produto vai estimar o preço final até tua casa (produto + frete HipoBuy + IVA) e analisar o anúncio: estado real, sinais de alerta e confiança no vendedor."],
  ["Preciso de conta?", "Sim, para pesquisar, abrir produtos ou ir para a HipoBuy. A conta é grátis e entras num clique com o Google ou o Discord."],
  ["Qual é a diferença para o Grátis?", "O Grátis chega para experimentar. O Pro é para quem compra com frequência: 10 pesquisas por dia, pesquisa por foto, todos os resultados de cada pesquisa, a loja completa de cada vendedor e filtros para encontrar vendedores de confiança."],
  ["Como passo para o Pro?", "O pagamento com cartão chega em breve. Até lá, fala connosco pelo Suporte."]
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
