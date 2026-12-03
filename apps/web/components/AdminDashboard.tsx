"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getRate } from "@/lib/api";
import { useToast } from "./Toast";

interface Day { day: string; signups: number; searches: number; cost_cny: number }
interface Member {
  id: string; email: string; created_at: string; confirmed: boolean; plan: string; admin: boolean;
  month_searches: number; total_searches: number; month_cost_cny: number; last_search: string | null; plan_limit: number;
}
interface Stats {
  generated_at: string;
  totals: {
    users: number; users_confirmed: number; users_7d: number; pro: number; searches_today: number; searches_month: number;
    requests_month: number; cost_today_cny: number; cost_month_cny: number; photo_month: number; avg_ms_month: number; empty_month: number;
  };
  daily: Day[];
  top_terms: { q: string; n: number; people: number }[];
  users: Member[];
  recent: { created_at: string; email: string | null; q: string; q_zh: string | null; kind: string; page: number; counted: boolean; items: number | null; took_ms: number | null; cost_cny: number }[];
}

const fmtInt = (n: number) => new Intl.NumberFormat("pt-PT").format(n);
const fmtEur = (n: number) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR", minimumFractionDigits: 2 }).format(n);
const fmtCny = (n: number) => `¥${Number(n).toFixed(2).replace(".", ",")}`;
const fmtDate = (s: string | null) => (s ? new Date(s).toLocaleString("pt-PT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "sem dados");
const fmtDay = (s: string) => new Date(s + "T12:00:00").toLocaleDateString("pt-PT", { day: "numeric", month: "short" });

/** Barras de um só valor por dia (30 dias), com dica ao passar o rato. Uma série: sem legenda, o título diz o que é. */
function DailyBars({ title, data, value, format }: { title: string; data: Day[]; value: (d: Day) => number; format: (n: number) => string }) {
  const [hover, setHover] = useState<number | null>(null);
  const vals = data.map(value);
  const max = Math.max(1, ...vals);
  const total = vals.reduce((a, b) => a + b, 0);
  const W = 600, H = 150, gap = 2, bw = (W - gap * (data.length - 1)) / data.length;
  const h = hover != null ? data[hover] : null;
  return (
    <section className="card p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        <span className="text-xs text-faint">30 dias · total {format(total)}</span>
      </div>
      <div className="relative mt-3">
        <svg viewBox={`0 0 ${W} ${H + 18}`} className="block h-auto w-full" role="img" aria-label={`${title}: total ${format(total)} em 30 dias`} onMouseLeave={() => setHover(null)}>
          <line x1="0" x2={W} y1={H} y2={H} stroke="#2A2D35" strokeWidth="1" />
          {data.map((d, i) => {
            const v = vals[i];
            const bh = v > 0 ? Math.max(2, (v / max) * (H - 8)) : 0;
            const x = i * (bw + gap);
            return (
              <g key={d.day} onMouseEnter={() => setHover(i)}>
                {/* área de toque maior que a barra */}
                <rect x={x} y={0} width={bw + gap} height={H} fill="transparent" />
                {bh > 0 && <path d={`M${x},${H} v${-(bh - 3)} q0,-3 3,-3 h${bw - 6} q3,0 3,3 v${bh - 3} z`} fill={hover === i ? "#A9C0FF" : "#4F78FF"} />}
              </g>
            );
          })}
          {[0, Math.floor(data.length / 2), data.length - 1].map((i) =>
            data[i] ? (
              <text key={i} x={i * (bw + gap) + bw / 2} y={H + 14} fontSize="11" fill="#8A92A6" textAnchor={i === 0 ? "start" : i === data.length - 1 ? "end" : "middle"}>
                {fmtDay(data[i].day)}
              </text>
            ) : null
          )}
        </svg>
        {h && (
          <div className="pointer-events-none absolute -top-1 right-0 rounded-lg border border-line bg-[#0B0C0F] px-2.5 py-1.5 text-xs text-ink shadow-lift">
            {fmtDay(h.day)}: <span className="font-semibold">{format(value(h))}</span>
          </div>
        )}
      </div>
    </section>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 font-display text-2xl font-black text-ink">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-faint">{sub}</p>}
    </div>
  );
}

export function AdminDashboard({ email }: { email: string }) {
  const toast = useToast();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rate, setRate] = useState<number | null>(null);
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const r = await fetch("/api/admin/stats", { cache: "no-store" });
      const j = await r.json();
      if (!j.ok) throw new Error();
      setStats(j.stats);
    } catch {
      setError("Não foi possível carregar as métricas.");
    }
  }, []);

  useEffect(() => {
    load();
    getRate().then((r) => setRate(r.rate));
  }, [load]);

  const eur = useCallback((cny: number) => (rate ? fmtEur(cny * rate) : fmtCny(cny)), [rate]);

  const members = useMemo(() => {
    const f = filter.trim().toLowerCase();
    return (stats?.users || []).filter((u) => !f || (u.email || "").toLowerCase().includes(f));
  }, [stats, filter]);

  async function setPlan(u: Member, plan: string) {
    if (plan === u.plan) return;
    setBusy(u.id);
    const r = await fetch("/api/admin/plan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ user: u.id, plan }) });
    setBusy(null);
    if (r.ok) {
      toast(`${u.email}: plano ${plan === "pro" ? "Pro" : "Grátis"}.`, "ok");
      load();
    } else toast("Não foi possível mudar o plano.", "err");
  }

  if (error) return <div className="container-app py-10"><div className="card p-8 text-center text-ink">{error} <button onClick={load} className="btn btn-ghost ml-3">Tentar de novo</button></div></div>;
  if (!stats) return <div className="container-app py-10 text-muted">A carregar o painel…</div>;
  const t = stats.totals;

  return (
    <div className="container-app container-wide space-y-6 py-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-black uppercase text-ink">Painel</h1>
          <p className="mt-1 text-sm text-muted">Só tu e o teu sócio veem esta página. Atualizado {fmtDate(stats.generated_at)} · {email}</p>
        </div>
        <button onClick={load} className="btn btn-ghost">Atualizar</button>
      </header>

      <section aria-label="Resumo" className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
        <Tile label="Contas" value={fmtInt(t.users)} sub={`+${t.users_7d} em 7 dias`} />
        <Tile label="Emails confirmados" value={fmtInt(t.users_confirmed)} sub={`${t.users ? Math.round((t.users_confirmed / t.users) * 100) : 0}% das contas`} />
        <Tile label="Plano Pro" value={fmtInt(t.pro)} sub={`${fmtEur(t.pro * 19.9)}/mês`} />
        <Tile label="Pesquisas hoje" value={fmtInt(t.searches_today)} />
        <Tile label="Pesquisas este mês" value={fmtInt(t.searches_month)} sub={`${t.photo_month} por foto`} />
        <Tile label="Gasto da API este mês" value={eur(t.cost_month_cny)} sub={`${fmtCny(t.cost_month_cny)} · ${fmtInt(t.requests_month)} pesquisas`} />
        <Tile label="Tempo médio" value={`${(t.avg_ms_month / 1000).toFixed(1).replace(".", ",")} s`} sub="por pesquisa" />
        <Tile label="Sem resultados" value={fmtInt(t.empty_month)} sub="pesquisas este mês" />
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <DailyBars title="Contas novas por dia" data={stats.daily} value={(d) => d.signups} format={fmtInt} />
        <DailyBars title="Pesquisas por dia" data={stats.daily} value={(d) => d.searches} format={fmtInt} />
        <DailyBars title="Gasto da API por dia" data={stats.daily} value={(d) => Number(d.cost_cny) * (rate || 1)} format={(n) => (rate ? fmtEur(n) : fmtCny(n))} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="card overflow-hidden lg:col-span-1">
          <h3 className="px-4 pt-4 text-sm font-semibold text-ink">Mais pesquisado (30 dias)</h3>
          <table className="mt-2 w-full text-sm">
            <thead className="text-left text-xs text-faint"><tr><th className="px-4 py-2 font-medium">Termo</th><th className="px-2 py-2 text-right font-medium">Pesquisas</th><th className="px-4 py-2 text-right font-medium">Pessoas</th></tr></thead>
            <tbody>
              {stats.top_terms.length === 0 && <tr><td colSpan={3} className="px-4 py-4 text-muted">Ainda sem pesquisas.</td></tr>}
              {stats.top_terms.map((x) => (
                <tr key={x.q} className="border-t border-line/60"><td className="px-4 py-2 text-ink">{x.q}</td><td className="px-2 py-2 text-right tabular-nums text-muted">{x.n}</td><td className="px-4 py-2 text-right tabular-nums text-muted">{x.people}</td></tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="card overflow-hidden lg:col-span-2">
          <h3 className="px-4 pt-4 text-sm font-semibold text-ink">Últimas pesquisas</h3>
          <div className="mt-2 max-h-[420px] overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-surface text-left text-xs text-faint"><tr><th className="px-4 py-2 font-medium">Quando</th><th className="px-2 py-2 font-medium">Conta</th><th className="px-2 py-2 font-medium">Pesquisa</th><th className="px-2 py-2 text-right font-medium">Result.</th><th className="px-4 py-2 text-right font-medium">Tempo</th></tr></thead>
              <tbody>
                {stats.recent.map((r, i) => (
                  <tr key={i} className="border-t border-line/60 align-top">
                    <td className="whitespace-nowrap px-4 py-2 text-muted">{fmtDate(r.created_at)}</td>
                    <td className="max-w-[180px] truncate px-2 py-2 text-muted" title={r.email || ""}>{r.email || "sem email"}</td>
                    <td className="px-2 py-2 text-ink">
                      {r.q}
                      {r.kind === "photo" && <span className="ml-1.5 rounded bg-surface2 px-1 text-[10px] text-muted">foto</span>}
                      {!r.counted && <span className="ml-1.5 rounded bg-surface2 px-1 text-[10px] text-muted">pág. {r.page}</span>}
                      {r.q_zh && <span className="block text-xs text-faint" lang="zh">{r.q_zh}</span>}
                    </td>
                    <td className="px-2 py-2 text-right tabular-nums text-muted">{r.items ?? "?"}</td>
                    <td className="px-4 py-2 text-right tabular-nums text-muted">{r.took_ms ? `${(r.took_ms / 1000).toFixed(1).replace(".", ",")} s` : "?"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4">
          <h3 className="text-sm font-semibold text-ink">Membros ({fmtInt(members.length)})</h3>
          <label className="w-full max-w-xs">
            <span className="sr-only">Procurar por email</span>
            <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Procurar por email…" className="input py-2 text-sm" />
          </label>
        </div>
        <div className="mt-3 max-h-[560px] overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-surface text-left text-xs text-faint">
              <tr><th className="px-4 py-2 font-medium">Email</th><th className="px-2 py-2 font-medium">Plano</th><th className="px-2 py-2 text-right font-medium">Este mês</th><th className="px-2 py-2 text-right font-medium">Total</th><th className="px-2 py-2 text-right font-medium">Gasto mês</th><th className="px-2 py-2 font-medium">Última pesquisa</th><th className="px-4 py-2 font-medium">Conta criada</th></tr>
            </thead>
            <tbody>
              {members.map((u) => {
                const near = !u.admin && u.month_searches >= u.plan_limit * 0.8;
                return (
                  <tr key={u.id} className="border-t border-line/60">
                    <td className="px-4 py-2 text-ink">
                      {u.email}
                      {u.admin && <span className="ml-1.5 rounded bg-royal/20 px-1.5 text-[10px] font-semibold text-brand-200">admin</span>}
                      {!u.confirmed && <span className="ml-1.5 rounded bg-surface2 px-1.5 text-[10px] text-muted">email por confirmar</span>}
                    </td>
                    <td className="px-2 py-2">
                      <label>
                        <span className="sr-only">Plano de {u.email}</span>
                        <select value={u.plan} disabled={busy === u.id} onChange={(e) => setPlan(u, e.target.value)} className="rounded-lg border border-line bg-surface2 px-2 py-1 text-xs text-ink">
                          <option value="free">Grátis</option>
                          <option value="pro">Pro</option>
                        </select>
                      </label>
                    </td>
                    <td className={`px-2 py-2 text-right tabular-nums ${near ? "font-semibold text-ink" : "text-muted"}`}>
                      {u.month_searches}{u.admin ? "" : ` / ${u.plan_limit}`}
                      {near && <span className="ml-1 text-[10px] text-brand-200">perto do limite</span>}
                    </td>
                    <td className="px-2 py-2 text-right tabular-nums text-muted">{u.total_searches}</td>
                    <td className="px-2 py-2 text-right tabular-nums text-muted">{eur(Number(u.month_cost_cny))}</td>
                    <td className="whitespace-nowrap px-2 py-2 text-muted">{fmtDate(u.last_search)}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-muted">{fmtDate(u.created_at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
