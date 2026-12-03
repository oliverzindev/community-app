"use client";
import Link from "next/link";
import { PlanCards, periodo, useAccount } from "./Account";
import { AI_ENABLED } from "@/lib/features";

const FAQ: [string, string][] = [
  ["O que conta como pesquisa?", "Cada pesquisa nova, por texto ou por foto. Mudar de página nos resultados da mesma pesquisa não gasta nada."],
  ["Quando voltam as pesquisas?", "No Grátis, à segunda-feira (6 por semana). No Pro, todos os dias à meia-noite (10 por dia). Hora de Lisboa."],
  ["O que faz a IA do Pro?", (AI_ENABLED ? "" : "Chega em breve. ") + "Em cada produto vai estimar o preço final até tua casa (produto + frete HipoBuy + IVA) e analisar o anúncio: estado real, sinais de alerta e confiança no vendedor."],
  ["Preciso de conta para ver produtos?", "Podes ver o site e o feed sem conta. Para abrir um produto e pesquisar, entra ou cria conta grátis."],
  ["Como passo para o Pro?", "O pagamento com cartão chega em breve. Até lá, fala connosco pelo Suporte."]
];

export function PlansView() {
  const { ready, user, quota } = useAccount();
  return (
    <>
      <PlanCards current={quota?.plan} large />

      <div className="mt-5 min-h-[52px]">
        {ready && !user && (
          <div className="flex flex-col gap-2 sm:flex-row">
            <Link href="/registo?next=/pesquisa" className="btn btn-primary flex-1 py-3 text-center">Criar conta grátis</Link>
            <Link href="/login?next=/planos" className="btn btn-ghost flex-1 py-3 text-center">Já tenho conta</Link>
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
