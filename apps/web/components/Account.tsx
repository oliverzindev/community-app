"use client";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { AccountQuota } from "@community/shared";
import { createClient } from "@/lib/supabase/client";
import { AI_ENABLED } from "@/lib/features";
import { SocialButtons } from "./SocialLogin";
import { useToast } from "./Toast";
import { loadFavorites } from "@/lib/favorites";
import { setHistoryOwner } from "@/lib/history";

export type GateReason = "login" | "search" | "photo" | "product" | "limit" | "pro-photo" | "pro-shops" | "pro-pages" | "pro-ai";
interface AccountUser {
  id: string;
  email?: string;
  confirmed?: boolean;
}
export interface Subscription {
  status: string;
  renews_at: string | null;
  cancel_at_period_end: boolean;
  first_paid_at: string | null;
}
interface AccountCtx {
  /** false até sabermos se há sessão (não abrir a janela de login antes disso) */
  ready: boolean;
  user: AccountUser | null;
  quota: AccountQuota | null;
  /** Subscrição Pro paga (Stripe), se existir. */
  sub: Subscription | null;
  /** true quando os pagamentos estão ligados */
  billing: boolean;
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
  sub: null,
  billing: false,
  refresh: async () => {},
  setQuota: () => {},
  gate: () => {}
});
export const useAccount = () => useContext(Ctx);

/** Planos (o preço e os limites reais vivem na base de dados; isto é só a montra). */
export const PLANS = [
  {
    id: "free", name: "Grátis", price: "0 €", per: "", searches: 6,
    tagline: "Para conhecer o site e fazer umas pesquisas por semana.",
    perks: ["6 pesquisas por semana, por texto", "A 1.ª página de cada pesquisa (20 produtos)", "Filtros de preço e estado", "Preço do produto em euros", "Favoritos e histórico sem limite"]
  },
  {
    id: "pro", name: "Pro", price: "19,90 €", oldPrice: "24,90 €", per: "/mês", searches: 10,
    tagline: "Para quem compra com frequência: encontras mais, mais depressa e com mais confiança.",
    perks: [
      "10 pesquisas por dia, cerca de 300 por mês (no Grátis são 24)",
      "Pesquisa por foto: tiras uma foto e encontramos o produto no Xianyu",
      "Todas as páginas de resultados, e cada uma já está carregada quando chegas lá",
      "Loja completa de cada vendedor, para veres tudo o que ele vende",
      "Filtro de melhores lojas e vendedores confiáveis",
      AI_ENABLED ? "IA: preço final até casa, com frete HipoBuy e IVA" : "IA: preço final até casa, com frete HipoBuy e IVA (em breve)",
      AI_ENABLED ? "IA: análise de risco do anúncio e do vendedor" : "IA: análise de risco do anúncio e do vendedor (em breve)",
      "Tudo o que o Grátis tem"
    ]
  }
] as const;

export function AccountProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<AccountUser | null>(null);
  const [quota, setQuota] = useState<AccountQuota | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const [sub, setSub] = useState<Subscription | null>(null);
  const [billing, setBilling] = useState(false);
  const [reason, setReason] = useState<GateReason | null>(null);

  const refresh = useCallback(async () => {
    try {
      const r = await fetch("/api/me", { cache: "no-store" });
      const j = await r.json();
      setUser(j.user ?? null);
      setQuota(j.quota ?? null);
      setRecent(Array.isArray(j.recent) ? j.recent : []);
      setSub(j.sub ?? null);
      setBilling(!!j.billing);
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

  // favoritos e histórico são da conta: recarregam sempre que a sessão muda
  const toast = useToast();
  const uid = user?.id ?? null;
  useEffect(() => {
    if (!ready) return;
    loadFavorites(uid);
    setHistoryOwner(uid);
  }, [ready, uid]);
  useEffect(() => {
    const onErr = (e: Event) => toast(String((e as CustomEvent).detail || "Não foi possível guardar."), "err");
    window.addEventListener("ca:favorites-error", onErr);
    return () => window.removeEventListener("ca:favorites-error", onErr);
  }, [toast]);

  return (
    <Ctx.Provider value={{ ready, user, quota, recent, sub, billing, refresh, setQuota, gate }}>
      <RenewalNotice />
      {children}
      <AccountGate reason={reason} user={user} quota={quota} onClose={() => setReason(null)} />
    </Ctx.Provider>
  );
}

const TITLES: Record<GateReason, { title: string; text: string }> = {
  login: { title: "Entra para continuar", text: "Para usar o site precisas de conta. É grátis e entras num clique com o Google ou o Discord." },
  search: { title: "Entra para pesquisar", text: "É grátis e entras num clique com o Google ou o Discord. Tens 6 pesquisas por semana no plano Grátis." },
  photo: { title: "Entra para pesquisar", text: "É grátis e entras num clique com o Google ou o Discord. A pesquisa por foto faz parte do plano Pro." },
  product: { title: "Entra para ver este produto", text: "Detalhes, fotos, especificações traduzidas e o link para a HipoBuy ficam disponíveis com conta. É grátis e entras num clique." },
  limit: { title: "Chegaste ao limite de pesquisas", text: "Passa para o Pro e fica com 10 pesquisas por dia, pesquisa por foto e todos os resultados de cada pesquisa." },
  "pro-photo": { title: "Pesquisa por foto é Pro", text: "Tira uma foto ou carrega uma imagem e encontramos o produto no Xianyu. Disponível no plano Pro." },
  "pro-shops": { title: "Lojas e filtros de lojas são Pro", text: "Abre a loja completa de cada vendedor e filtra por melhores lojas e vendedores confiáveis. Disponível no plano Pro." },
  "pro-pages": { title: "Vê as páginas seguintes com o Pro", text: "No Grátis vês a 1.ª página de cada pesquisa (20 produtos). No Pro passas às páginas seguintes, e cada uma já está carregada quando chegas lá." },
  "pro-ai": { title: "Funções de IA são Pro", text: "Preço final até casa (frete + IVA) e análise de risco de cada anúncio. Disponível no plano Pro." }
};

/** Motivos em que, sem sessão, a janela mostra só o login (sem os planos). */
const LOGIN_REASONS: GateReason[] = ["login", "search", "photo", "product"];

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

            {/* sem sessão: o mais importante é entrar (Google / Discord); os planos ficam por baixo */}
            {!user && (
              <div className="mt-5">
                <SocialButtons next={next} />
                <p className="mt-3 text-center text-xs text-faint">
                  Preferes email?{" "}
                  <Link href={`/login?next=${q}`} onClick={onClose} className="font-semibold text-brand-300 hover:text-brand-200">Entrar</Link>
                  {" "}ou{" "}
                  <Link href={`/registo?next=${q}`} onClick={onClose} className="font-semibold text-brand-300 hover:text-brand-200">criar conta</Link>
                </p>
              </div>
            )}

            {(user || !LOGIN_REASONS.includes(reason)) && <PlanCards current={quota?.plan} className="mt-5" />}

            {quota && reason === "limit" && (
              <p className="mt-4 text-sm text-muted">
                Usaste {quota.used} de {quota.limit} pesquisas {periodo(quota)}. Voltam {quando(quota)}.
              </p>
            )}

            {!user ? null : (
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

/** Cartões dos planos (janela de conta e página /planos). O Pro tem brilho animado e preço de lançamento. */
export function PlanCards({ current, className = "", large = false }: { current?: string | null; className?: string; large?: boolean }) {
  return (
    <ul className={`grid gap-3 sm:grid-cols-2 ${large ? "sm:gap-5" : ""} ${className}`} aria-label="Planos">
      {PLANS.map((p) =>
        p.id === "pro" ? (
          <ProCard key={p.id} plan={p} current={current === p.id} large={large} />
        ) : (
          <li key={p.id} className={`rounded-xl border border-line bg-surface2/60 ${large ? "p-6" : "p-4"}`}>
            <PlanBody plan={p} current={current === p.id} large={large} />
          </li>
        )
      )}
    </ul>
  );
}

type Plan = (typeof PLANS)[number];

function PlanBody({ plan: p, current, large }: { plan: Plan; current: boolean; large: boolean }) {
  return (
    <>
      <div className="flex items-baseline justify-between gap-2">
        <span className={`font-display font-extrabold uppercase text-ink ${large ? "text-xl" : "text-base"}`}>{p.name}</span>
        {current && <span className="rounded-full bg-ink px-2 py-0.5 text-[11px] font-bold text-navy">O teu plano</span>}
      </div>
      {"oldPrice" in p && p.oldPrice && (
        <p className="mt-1 flex items-center gap-2 text-sm">
          <s className="text-faint" aria-label={`Antes ${p.oldPrice}`}>{p.oldPrice}</s>
          <span className="rounded-full bg-royal px-2 py-0.5 text-[11px] font-bold text-white">Preço de lançamento</span>
        </p>
      )}
      <p className="mt-1">
        <span className={`font-display font-black text-ink ${large ? "text-4xl" : "text-2xl"}`}>{p.price}</span>
        <span className="text-sm text-muted">{p.per}</span>
      </p>
      <p className="mt-2 text-sm text-ink/85">{p.tagline}</p>
      <ul className="mt-3 space-y-1.5 text-sm text-muted">
        {p.perks.map((k) => (
          <li key={k} className="flex gap-2">
            <span className="text-brand-300" aria-hidden>✓</span>
            {k}
          </li>
        ))}
      </ul>
      {p.id === "pro" && <ProAction />}
    </>
  );
}

/** Faíscas fixas (posição em % do cartão), cada uma a piscar no seu tempo. */
const SPARKS = [
  { x: 88, y: 12, s: 10, d: 0 },
  { x: 70, y: 6, s: 6, d: 0.9 },
  { x: 94, y: 46, s: 7, d: 1.6 },
  { x: 8, y: 88, s: 8, d: 0.5 },
  { x: 60, y: 92, s: 5, d: 2.1 },
  { x: 40, y: 10, s: 5, d: 1.3 }
];

/** Plano Pro: contorno azul a rodar, brilho a passar pelo cartão e faíscas. Parado com "reduzir movimento". */
function ProCard({ plan, current, large }: { plan: Plan; current: boolean; large: boolean }) {
  const reduce = useReducedMotion();
  return (
    <li className="relative isolate overflow-hidden rounded-xl p-[1.5px] shadow-[0_18px_50px_-18px_rgba(46,91,255,.75)]">
      {/* contorno: gradiente cónico a rodar por trás do cartão */}
      <motion.span
        aria-hidden
        className="absolute inset-[-75%] -z-10 bg-[conic-gradient(from_0deg,#2E5BFF_0deg,#9DB4FF_60deg,#2E5BFF_120deg,#121316_200deg,#2E5BFF_300deg,#2E5BFF_360deg)]"
        animate={reduce ? undefined : { rotate: 360 }}
        transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
      />
      <div className={`relative h-full overflow-hidden rounded-[10px] bg-gradient-to-br from-[#14204d] via-[#101a3f] to-[#0d1430] ${large ? "p-6" : "p-4"}`}>
        {/* brilho que atravessa o cartão */}
        {!reduce && (
          <motion.span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/[0.13] to-transparent"
            animate={{ x: ["0%", "450%"] }}
            transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 2.4, ease: "easeInOut" }}
          />
        )}
        {/* faíscas */}
        {SPARKS.map((k, n) => (
          <motion.svg
            key={n}
            aria-hidden
            viewBox="0 0 24 24"
            width={k.s * (large ? 1.6 : 1.2)}
            height={k.s * (large ? 1.6 : 1.2)}
            className="pointer-events-none absolute text-[#BFD0FF]"
            style={{ left: `${k.x}%`, top: `${k.y}%` }}
            initial={{ opacity: reduce ? 0.6 : 0, scale: 0.6 }}
            animate={reduce ? undefined : { opacity: [0, 1, 0], scale: [0.5, 1.1, 0.5], rotate: [0, 45, 90] }}
            transition={{ duration: 1.8, repeat: Infinity, repeatDelay: 1.2, delay: k.d, ease: "easeInOut" }}
          >
            <path d="M12 0 C13 8 16 11 24 12 C16 13 13 16 12 24 C11 16 8 13 0 12 C8 11 11 8 12 0 Z" fill="currentColor" />
          </motion.svg>
        ))}
        <div className="relative">
          <PlanBody plan={plan} current={current} large={large} />
        </div>
      </div>
    </li>
  );
}

/** "hoje" ou "este mês", conforme o plano. */
export function periodo(q: { period?: string } | null) {
  return q?.period === "day" ? "hoje" : q?.period === "week" ? "esta semana" : "este mês";
}

/** "amanhã" ou "a 7 de dezembro" (quando o limite recomeça). */
export function quando(q: { period?: string; resets_at: string }) {
  if (q.period === "day") return "amanhã";
  const d = new Date(q.resets_at).toLocaleDateString("pt-PT", { weekday: q.period === "week" ? "long" : undefined, day: "numeric", month: "long" });
  return `${q.period === "week" ? "na " : "a "}${d}`;
}

/** Plano pago (ou admin): tem acesso às funções Pro. */
export function isPro(q: AccountQuota | null) {
  return !!q && (q.plan === "pro" || q.is_admin);
}

/** "Restam 2 de 3 pesquisas hoje" (só com conta). */
export function QuotaNote({ className = "" }: { className?: string }) {
  const { user, quota, gate } = useAccount();
  if (!user || !quota || quota.is_admin) return null;
  const low = quota.remaining <= 2;
  return (
    <p className={`text-xs ${low ? "text-amber-300" : "text-faint"} ${className}`}>
      {quota.remaining > 0 ? `Restam ${quota.remaining} de ${quota.limit} pesquisas ${periodo(quota)} (plano ${quota.plan_name}).` : `Usaste todas as pesquisas ${quota.period === "day" ? "de hoje" : quota.period === "week" ? "desta semana" : "deste mês"}. Voltam ${quando(quota)}.`}{" "}
      {quota.plan === "free" && (
        <button type="button" onClick={() => gate("limit")} className="font-semibold text-brand-300 underline-offset-2 hover:underline">
          Ver planos
        </button>
      )}
    </p>
  );
}

/** Data curta em português: "6 de dezembro". */
export const dataCurta = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("pt-PT", { day: "numeric", month: "long" }) : "");

/** Dias até uma data (arredondado para cima). */
const diasAte = (iso: string | null) => (iso ? Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000) : Infinity);

/** Chama a API da subscrição; se vier um link (Stripe), abre-o. */
export async function acaoAssinatura(acao: "assinar" | "cancelar" | "retomar" | "gerir") {
  const r = await fetch("/api/assinatura", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ acao }) });
  const j = await r.json().catch(() => ({}));
  // só segue para páginas da Stripe (checkout e portal do cliente)
  if (j?.url && /^https:\/\/(checkout|billing)\.stripe\.com\//.test(j.url)) window.location.href = j.url;
  return j as { ok?: boolean; error?: string; url?: string };
}

/** Botão do cartão Pro: assinar (quando os pagamentos estão ligados) ou "em breve". */
function ProAction() {
  const { user, quota, billing, gate, sub } = useAccount();
  const toast = useToast();
  const [aAbrir, setAAbrir] = useState(false);
  if (!billing) return <p className="mt-3 text-xs text-faint">Pagamento com cartão em breve.</p>;
  if (user && quota?.plan === "pro" && sub) return <p className="mt-3 text-xs text-brand-200">É o teu plano atual. Gere a subscrição em baixo.</p>;
  return (
    <button
      type="button"
      disabled={aAbrir}
      onClick={async () => {
        if (!user) return gate("login");
        setAAbrir(true);
        const j = await acaoAssinatura("assinar");
        if (!j.url) {
          setAAbrir(false);
          toast(j.error || "Não foi possível abrir o pagamento.", "err");
        }
      }}
      className="btn btn-primary mt-4 w-full py-3"
    >
      {aAbrir ? "A abrir o pagamento…" : "Assinar o Pro"}
    </button>
  );
}

/** Faixa no topo nos 3 dias antes da renovação (e quando um pagamento falhou). */
function RenewalNotice() {
  const { sub } = useAccount();
  const [fechado, setFechado] = useState(false);
  if (!sub || fechado) return null;
  const falhou = sub.status === "past_due";
  const dias = diasAte(sub.renews_at);
  if (!falhou && (sub.cancel_at_period_end || sub.status !== "active" || dias > 3 || dias < 0)) return null;
  return (
    <div role="status" className={`relative z-40 border-b py-2.5 pl-4 pr-10 text-center text-sm ${falhou ? "border-rose-400/30 bg-rose-500/15 text-rose-100" : "border-brand-400/30 bg-royal/20 text-brand-100"}`}>
      {falhou
        ? "O último pagamento do Pro falhou. Atualiza o cartão para não perderes o Pro."
        : `A tua subscrição Pro renova ${dias <= 1 ? "amanhã" : `a ${dataCurta(sub.renews_at)}`} por 19,90 €.`}{" "}
      <Link href="/planos#subscricao" className="font-semibold underline underline-offset-2">{falhou ? "Atualizar" : "Gerir ou cancelar"}</Link>
      <button type="button" onClick={() => setFechado(true)} aria-label="Fechar aviso" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 opacity-70 hover:opacity-100">✕</button>
    </div>
  );
}
