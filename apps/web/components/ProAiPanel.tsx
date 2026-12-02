"use client";
import { useState } from "react";
import { isPro, useAccount } from "./Account";

type Risco = "baixo" | "medio" | "alto";
interface Line { name: string; days: string; shipEur: number; impostos: "incluidos" | "destinatario" }
interface Result {
  analysis: { risco: Risco; resumo: string; estado: string; alertas: string[]; positivos: string[]; pesoG: number; tipo: string } | null;
  cost: {
    itemEur: number;
    chinaPostEur: number;
    pesoG: number;
    best: (Line & { totalEur: number }) | null;
    alt: (Line & { ivaEur: number; direitosEur: number; cttEur: number; totalEur: number }) | null;
  } | null;
}

const eur = (n: number) => n.toLocaleString("pt-PT", { style: "currency", currency: "EUR" });
const RISCO: Record<Risco, { label: string; cls: string; dot: string }> = {
  baixo: { label: "Risco baixo", cls: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300", dot: "bg-emerald-400" },
  medio: { label: "Risco médio", cls: "border-amber-500/40 bg-amber-500/10 text-amber-300", dot: "bg-amber-400" },
  alto: { label: "Risco alto", cls: "border-rose-500/40 bg-rose-500/10 text-rose-300", dot: "bg-rose-400" }
};

/** Painel "IA Pro" no detalhe do produto: preço final até casa e análise de risco. */
export function ProAiPanel({ productId }: { productId: string }) {
  const { ready, user, quota, gate } = useAccount();
  const pro = isPro(quota);
  const [state, setState] = useState<{ s: "idle" | "loading" | "ok" | "err"; data?: Result; error?: string }>({ s: "idle" });

  async function run() {
    setState({ s: "loading" });
    try {
      const r = await fetch(`/api/ia/produto?id=${encodeURIComponent(productId)}`, { cache: "no-store" });
      const j = await r.json();
      if (j.code === "PRO_REQUIRED") {
        setState({ s: "idle" });
        gate("pro-ai");
        return;
      }
      if (!j.ok) throw new Error(j.error);
      setState({ s: "ok", data: j });
    } catch (e) {
      setState({ s: "err", error: (e as Error).message || "Não foi possível analisar agora." });
    }
  }

  if (!ready || !user) return null;

  return (
    <section aria-labelledby="ia-pro" className="relative overflow-hidden rounded-2xl border border-royal/40 bg-gradient-to-br from-[#14204d]/80 to-[#0d1430]/80 p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 id="ia-pro" className="flex items-center gap-2 font-display text-base font-bold text-white">
          <span aria-hidden className="text-brand-300">✦</span> IA Pro
        </h3>
        {!pro && <span className="rounded-full bg-royal/25 px-2 py-0.5 text-[11px] font-bold text-brand-200">🔒 Pro</span>}
      </div>

      {!pro && (
        <>
          <ul className="mt-2 space-y-1 text-sm text-muted">
            <li>• Preço final até tua casa: produto + frete HipoBuy + IVA</li>
            <li>• Análise de risco do anúncio e do vendedor</li>
          </ul>
          <button type="button" onClick={() => gate("pro-ai")} className="btn btn-primary mt-3 w-full py-2.5">
            Desbloquear com o Pro
          </button>
        </>
      )}

      {pro && state.s === "idle" && (
        <>
          <p className="mt-1.5 text-sm text-muted">Calcula o preço final até Portugal e analisa este anúncio e o vendedor.</p>
          <button type="button" onClick={run} className="btn btn-primary mt-3 w-full py-2.5">
            Analisar com IA
          </button>
        </>
      )}

      {pro && state.s === "loading" && (
        <div className="mt-3 space-y-2" aria-live="polite">
          <p className="text-sm text-muted">A ler o anúncio e a calcular o frete…</p>
          <div className="h-3 w-3/4 animate-pulse rounded bg-white/10" />
          <div className="h-3 w-1/2 animate-pulse rounded bg-white/10" />
          <div className="h-16 animate-pulse rounded-xl bg-white/5" />
        </div>
      )}

      {pro && state.s === "err" && (
        <div className="mt-2 text-sm">
          <p className="text-ink">{state.error}</p>
          <button type="button" onClick={run} className="btn btn-ghost mt-2 text-sm">Tentar de novo</button>
        </div>
      )}

      {pro && state.s === "ok" && state.data && <AiResult data={state.data} />}
    </section>
  );
}

function AiResult({ data }: { data: Result }) {
  const { analysis: a, cost: c } = data;
  return (
    <div className="mt-3 space-y-4">
      {c?.best && (
        <div>
          <p className="text-xs font-semibold text-brand-300">Preço final até Portugal</p>
          <p className="mt-0.5 font-display text-3xl font-black text-white">≈ {eur(c.best.totalEur)}</p>
          <dl className="mt-2 space-y-1 text-sm">
            <Row k="Produto" v={eur(c.itemEur)} />
            {c.chinaPostEur > 0 && <Row k="Portes dentro da China" v={eur(c.chinaPostEur)} />}
            <Row k={`Frete ${c.best.name}${c.best.days ? ` · ${c.best.days}` : ""}`} v={eur(c.best.shipEur)} />
            <Row k="IVA e alfândega à chegada" v="0 € (linha Tax free)" />
          </dl>
          <p className="mt-1.5 text-[11px] leading-4 text-faint">
            Peso estimado pela IA: {(c.pesoG / 1000).toLocaleString("pt-PT", { maximumFractionDigits: 1 })} kg com embalagem. Frete da calculadora da HipoBuy com o desconto atual; o valor real depende da pesagem no armazém. Não inclui a taxa de serviço da HipoBuy.
          </p>
          {c.alt && (
            <details className="mt-2 text-xs text-muted">
              <summary className="cursor-pointer font-semibold text-brand-300">Comparar com linha mais barata sem impostos incluídos ({eur(c.alt.totalEur)})</summary>
              <dl className="mt-2 space-y-1">
                <Row k={`Frete ${c.alt.name}`} v={eur(c.alt.shipEur)} />
                <Row k="Direitos aduaneiros" v={eur(c.alt.direitosEur)} />
                <Row k="IVA 23%" v={eur(c.alt.ivaEur)} />
                <Row k="Desalfandegamento CTT" v={eur(c.alt.cttEur)} />
              </dl>
              <p className="mt-1 text-[11px] text-faint">Nestas linhas pagas os impostos à chegada.</p>
            </details>
          )}
        </div>
      )}

      {a && (
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold ${RISCO[a.risco].cls}`}>
              <span className={`h-2 w-2 rounded-full ${RISCO[a.risco].dot}`} aria-hidden /> {RISCO[a.risco].label}
            </span>
            {a.estado && <span className="text-xs text-muted">{a.estado}</span>}
          </div>
          {a.resumo && <p className="mt-2 text-sm leading-6 text-ink">{a.resumo}</p>}
          {a.alertas.length > 0 && (
            <ul className="mt-2 space-y-1 text-sm">
              {a.alertas.map((x) => (
                <li key={x} className="flex gap-2 text-rose-200"><span aria-hidden>⚠</span>{x}</li>
              ))}
            </ul>
          )}
          {a.positivos.length > 0 && (
            <ul className="mt-2 space-y-1 text-sm">
              {a.positivos.map((x) => (
                <li key={x} className="flex gap-2 text-emerald-200"><span aria-hidden>✓</span>{x}</li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-[11px] text-faint">Análise automática com base no anúncio. Confirma sempre com o vendedor antes de comprar.</p>
        </div>
      )}
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted">{k}</dt>
      <dd className="shrink-0 font-semibold text-ink">{v}</dd>
    </div>
  );
}
