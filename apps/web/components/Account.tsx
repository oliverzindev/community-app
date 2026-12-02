"use client";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { AccountQuota } from "@community/shared";
import { createClient } from "@/lib/supabase/client";

export type GateReason = "search" | "photo" | "product" | "limit";
interface AccountUser {
  id: string;
  email?: string;
  confirmed?: boolean;
}
interface AccountCtx {
  /** false até sabermos se há sessão (não abrir a janela de login antes disso) */
  ready: boolean;
  user: AccountUser | null;
  quota: AccountQuota | null;
  /** Últimas pesquisas desta conta (vêm do servidor; iguais em todos os dispositivos). */
  recent: string[];
  refresh: () => Promise<void>;
  setQuota: (q: AccountQuota | null) => void;
  /** Abre a janela de conta/planos. */
  gate: (reason: GateReason) => void;
}

const Ctx = createContext<AccountCtx>({
  ready: false,
  user: null,
  quota: null,
  recent: [],
  refresh: async () => {},
  setQuota: () => {},
  gate: () => {}
});
export const useAccount = () => useContext(Ctx);

/** Planos (o preço e os limites reais vivem na base de dados; isto é só a montra). */
export const PLANS = [
  { id: "free", name: "Grátis", price: "0 €", per: "", searches: 10, perks: ["10 pesquisas por dia", "Pesquisa por foto", "Detalhes e preço em euros", "Favoritos e histórico"] },
  { id: "pro", name: "Pro", price: "19,90 €", per: "/mês", searches: 100, perks: ["100 pesquisas por mês", "Tudo do plano Grátis"] }
] as const;

export function AccountProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<AccountUser | null>(null);
  const [quota, setQuota] = useState<AccountQuota | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const [reason, setReason] = useState<GateReason | null>(null);

  const refresh = useCallback(async () => {
    try {
      const r = await fetch("/api/me", { cache: "no-store" });
      const j = await r.json();
      setUser(j.user ?? null);
      setQuota(j.quota ?? null);
      setRecent(Array.isArray(j.recent) ? j.recent : []);
    } catch {
      /* sem rede: mantém o que havia */
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    refresh();
    const supabase = createClient();
    const sub = supabase?.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") refresh();
    });
    return () => sub?.data.subscription.unsubscribe();
  }, [refresh]);

  const gate = useCallback((r: GateReason) => setReason(r), []);

  return (
    <Ctx.Provider value={{ ready, user, quota, recent, refresh, setQuota, gate }}>
      {children}
      <AccountGate reason={reason} user={user} quota={quota} onClose={() => setReason(null)} />
    </Ctx.Provider>
  );
}

const TITLES: Record<GateReason, { title: string; text: string }> = {
  search: { title: "Cria a tua conta para pesquisar", text: "É grátis e leva 1 minuto. Tens 10 pesquisas por dia no plano Grátis." },
  photo: { title: "Cria a tua conta para pesquisar por foto", text: "É grátis e leva 1 minuto. Tens 10 pesquisas por dia no plano Grátis." },
  product: { title: "Entra para ver este produto", text: "Os detalhes, fotos e especificações traduzidas estão disponíveis com conta. É grátis." },
  limit: { title: "Chegaste ao limite de pesquisas", text: "No Grátis, as pesquisas voltam amanhã. Ou passa para o Pro e fica com 100 por mês." }
};

function AccountGate({ reason, user, quota, onClose }: { reason: GateReason | null; user: AccountUser | null; quota: AccountQuota | null; onClose: () => void }) {
  const reduce = useReducedMotion();
  const panel = useRef<HTMLDivElement>(null);
  const [next, setNext] = useState("/");

  useEffect(() => {
    if (!reason) return;
    setNext(window.location.pathname + window.location.search);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const t = setTimeout(() => panel.current?.querySelector<HTMLElement>("a,button")?.focus(), 50);
    return () => {
      window.removeEventListener("keydown", onKey);
      clearTimeout(t);
    };
  }, [reason, onClose]);

  const t = reason ? TITLES[reason] : null;
  const q = encodeURIComponent(next);
  return (
    <AnimatePresence>
      {reason && t && (
        <motion.div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-[#050506]/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby="gate-title"
            onClick={(e) => e.stopPropagation()}
            initial={reduce ? false : { y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { y: 24, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="card max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-b-none p-5 sm:rounded-2xl sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="gate-title" className="font-display text-xl font-black uppercase text-ink sm:text-2xl">{t.title}</h2>
                <p className="mt-1.5 text-sm text-muted">{t.text}</p>
              </div>
              <button type="button" onClick={onClose} aria-label="Fechar" className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line text-muted hover:text-ink">
                ✕
              </button>
            </div>

            <PlanCards current={quota?.plan} className="mt-5" />

            {quota && reason === "limit" && (
              <p className="mt-4 text-sm text-muted">
                Usaste {quota.used} de {quota.limit} pesquisas {periodo(quota)}. Voltam {quota.period === "day" ? "amanhã" : `a ${new Date(quota.resets_at).toLocaleDateString("pt-PT", { day: "numeric", month: "long" })}`}.
              </p>
            )}

            {!user ? (
              <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                <Link href={`/registo?next=${q}`} onClick={onClose} className="btn btn-primary flex-1 py-3 text-center">
                  Criar conta grátis
                </Link>
                <Link href={`/login?next=${q}`} onClick={onClose} className="btn btn-ghost flex-1 py-3 text-center">
                  Já tenho conta
                </Link>
              </div>
            ) : (
              <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                <button type="button" onClick={onClose} className="btn btn-ghost flex-1 py-3">
                  Fechar
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Cartões dos planos (janela de conta e página /planos). */
export function PlanCards({ current, className = "", large = false }: { current?: string | null; className?: string; large?: boolean }) {
  return (
    <ul className={`grid gap-3 sm:grid-cols-2 ${large ? "sm:gap-5" : ""} ${className}`} aria-label="Planos">
      {PLANS.map((p) => (
        <li key={p.id} className={`rounded-xl border ${large ? "p-6" : "p-4"} ${p.id === "pro" ? "border-royal bg-royal/10" : "border-line bg-surface2/60"}`}>
          <div className="flex items-baseline justify-between gap-2">
            <span className={`font-display font-extrabold uppercase text-ink ${large ? "text-xl" : "text-base"}`}>{p.name}</span>
            {current === p.id && <span className="rounded-full bg-ink px-2 py-0.5 text-[11px] font-bold text-navy">O teu plano</span>}
          </div>
          <p className="mt-1">
            <span className={`font-display font-black text-ink ${large ? "text-4xl" : "text-2xl"}`}>{p.price}</span>
            <span className="text-sm text-muted">{p.per}</span>
          </p>
          <ul className="mt-3 space-y-1.5 text-sm text-muted">
            {p.perks.map((k) => (
              <li key={k} className="flex gap-2">
                <span className="text-brand-300" aria-hidden>✓</span>
                {k}
              </li>
            ))}
          </ul>
          {p.id === "pro" && <p className="mt-3 text-xs text-faint">Pagamento com cartão em breve.</p>}
        </li>
      ))}
    </ul>
  );
}

/** "hoje" ou "este mês", conforme o plano. */
export function periodo(q: { period?: string } | null) {
  return q?.period === "day" ? "hoje" : "este mês";
}

/** "Restam 7 de 10 pesquisas hoje" (só com conta). */
export function QuotaNote({ className = "" }: { className?: string }) {
  const { user, quota, gate } = useAccount();
  if (!user || !quota || quota.is_admin) return null;
  const low = quota.remaining <= 2;
  return (
    <p className={`text-xs ${low ? "text-amber-300" : "text-faint"} ${className}`}>
      {quota.remaining > 0 ? `Restam ${quota.remaining} de ${quota.limit} pesquisas ${periodo(quota)} (plano ${quota.plan_name}).` : `Usaste todas as pesquisas ${quota.period === "day" ? "de hoje" : "deste mês"}.`}{" "}
      {quota.plan === "free" && (
        <button type="button" onClick={() => gate("limit")} className="font-semibold text-brand-300 underline-offset-2 hover:underline">
          Ver planos
        </button>
      )}
    </p>
  );
}
