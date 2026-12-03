"use client";
import { useState } from "react";
import { isPro, useAccount } from "./Account";
import { AI_ENABLED } from "@/lib/features";

type Risco = "baixo" | "medio" | "alto";
interface Line {
  name: string;
  carrier: "DHL" | "DPD";
  via: string;
  days: string;
  shipEur: number;
  originalEur: number | null;
  impostos: "incluidos" | "destinatario";
  impostosLabel: string;
  impostosChegadaEur: number;
  totalEur: number;
  cobradoG: number;
  volumetricoG: number | null;
}
interface Result {
  aiError?: string;
  analysis: { risco: Risco; resumo: string; estado: string; alertas: string[]; positivos: string[]; pesoG: number; tipo: string } | null;
  cost: {
    itemEur: number;
    chinaPostEur: number;
    pesoG: number;
    dimCm: { c: number; l: number; a: number } | null;
    categoria: { code: string; label: string } | null;
    bloqueadas: { name: string; carrier: "DHL" | "DPD"; motivo: string }[];
    lines: Line[];
  } | null;
}

const kg = (g: number) => `${(g / 1000).toLocaleString("pt-PT", { maximumFractionDigits: 1 })} kg`;
const volMax = (lines: { volumetricoG: number | null }[]) => Math.max(0, ...lines.map((l) => l.volumetricoG || 0));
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

  if (!AI_ENABLED)
    return (
      <section aria-labelledby="ia-pro" className="relative overflow-hidden rounded-2xl border border-royal/40 bg-gradient-to-br from-[#14204d]/80 to-[#0d1430]/80 p-4">
        <div className="flex items-center justify-between gap-3">
          <h3 id="ia-pro" className="flex items-center gap-2 font-display text-base font-bold text-white">
            <span aria-hidden className="text-brand-300">✦</span> IA Pro
          </h3>
          <span className="rounded-full bg-royal/25 px-2 py-0.5 text-[11px] font-bold text-brand-200">Em breve</span>
        </div>
        <ul className="mt-2 space-y-1 text-sm text-muted">
          <li>• Preço final até tua casa: produto + frete HipoBuy + IVA</li>
          <li>• Análise de risco do anúncio e do vendedor</li>
        </ul>
      </section>
    );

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
      {pro && state.s === "ok" && state.data && !state.data.analysis && (
        <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-100">
          <p>A avaliação do anúncio não ficou pronta desta vez.</p>
          {state.data.aiError && <p className="mt-1 break-words text-[11px] text-amber-200/70">Detalhe: {state.data.aiError}</p>}
          <button type="button" onClick={run} className="btn btn-ghost mt-2 text-sm">Avaliar de novo</button>
        </div>
      )}
    </section>
  );
}

function AiResult({ data }: { data: Result }) {
  const { analysis: a, cost: c } = data;
  return (
    <div className="mt-3 space-y-4">
      {c && c.lines.length === 0 && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-100">
          <p className="font-semibold">Nenhuma linha DHL ou DPD da HipoBuy aceita este produto{c.categoria ? ` (${c.categoria.label})` : ""}.</p>
          <p className="mt-1 text-xs text-rose-200/80">Confirma com o suporte da HipoBuy antes de comprar.</p>
        </div>
      )}

      {c && c.lines.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-brand-300">Preço final até Portugal</p>
          <p className="mt-0.5 font-display text-3xl font-black text-white">
            <span className="mr-1 align-middle text-sm font-semibold text-muted">desde</span>
            {eur(c.lines[0].totalEur)}
          </p>
          <p className="text-xs text-muted">
            Produto {eur(c.itemEur)}
            {c.chinaPostEur > 0 ? ` + portes na China ${eur(c.chinaPostEur)}` : ""} + frete
          </p>

          {/* pacote estimado pela IA (é com isto que a HipoBuy calcula o frete) */}
          <div className="mt-3 flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
            <PackageIcon />
            <div className="min-w-0 text-sm">
              <p className="text-xs font-semibold text-brand-300">Pacote estimado</p>
              <p className="font-semibold text-ink">
                {c.dimCm ? `${c.dimCm.c} × ${c.dimCm.l} × ${c.dimCm.a} cm` : "Medidas não estimadas"}
                <span className="text-muted"> · {kg(c.pesoG)} real</span>
              </p>
              {c.categoria && (
                <p className="text-[11px] text-muted">
                  Categoria HipoBuy: <span className="font-semibold text-ink">{c.categoria.label}</span>
                </p>
              )}
              {volMax(c.lines) > c.pesoG && (
                <p className="text-[11px] text-muted">Peso volumétrico até {kg(volMax(c.lines))}: as transportadoras cobram o maior dos dois.</p>
              )}
            </div>
          </div>

          <p className="mt-3 text-xs font-semibold text-brand-300">Frete HipoBuy · DHL e DPD</p>
          <ul className="mt-1.5 space-y-1.5">
            {c.lines.map((l, i) => (
              <li key={l.name} className={`rounded-xl border px-3 py-2 ${i === 0 ? "border-royal/60 bg-royal/10" : "border-white/10 bg-white/[0.03]"}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                      <span className={`rounded px-1.5 py-px text-[10px] font-black ${l.carrier === "DHL" ? "bg-[#FFCC00] text-[#D40511]" : "bg-[#DC0032] text-white"}`}>{l.carrier}</span>
                      <span className="truncate">{l.name}</span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {l.via} · {l.days} · {l.impostosLabel}
                      {l.impostosChegadaEur > 0 ? ` (+${eur(l.impostosChegadaEur)})` : ""}
                      {l.cobradoG > c.pesoG + 50 ? ` · cobra ${kg(l.cobradoG)}` : ""}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-bold text-ink">{eur(l.shipEur)}</p>
                    {l.originalEur && <s className="text-[11px] text-faint">{eur(l.originalEur)}</s>}
                  </div>
                </div>
                <p className="mt-1 text-right text-xs text-muted">
                  Total até casa <span className="font-semibold text-white">{eur(l.totalEur)}</span>
                </p>
              </li>
            ))}
          </ul>
          {c.bloqueadas.length > 0 && (
            <details className="mt-2 text-xs text-muted">
              <summary className="cursor-pointer font-semibold text-brand-300">
                {c.bloqueadas.length} {c.bloqueadas.length === 1 ? "linha não aceita" : "linhas não aceitam"} este produto
              </summary>
              <ul className="mt-1.5 space-y-1">
                {c.bloqueadas.map((b) => (
                  <li key={b.name} className="flex items-center justify-between gap-3 rounded-lg bg-white/[0.03] px-2.5 py-1.5 opacity-70">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className="rounded bg-white/10 px-1.5 py-px text-[10px] font-black text-white/70">{b.carrier}</span>
                      <span className="truncate line-through">{b.name}</span>
                    </span>
                    <span className="shrink-0 text-[11px]">{b.motivo}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
          <p className="mt-1.5 text-[11px] leading-4 text-faint">
            Preços diretos da calculadora da HipoBuy, com o desconto em vigor, para o pacote estimado acima. O valor final depende da pesagem e das medidas reais no armazém. Não inclui a taxa de serviço da HipoBuy.
          </p>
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

function PackageIcon() {
  return (
    <svg aria-hidden width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-brand-300">
      <path d="M21 8 12 3 3 8v8l9 5 9-5V8Z" />
      <path d="m3 8 9 5 9-5M12 13v8M7.5 5.5l9 5" />
    </svg>
  );
}
