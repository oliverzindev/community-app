"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, useAnimationControls, useReducedMotion } from "framer-motion";
import { createClient } from "@/lib/supabase/client";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@/lib/supabase/config";
import { AuthShowcase } from "./AuthShowcase";
import { Logo } from "./Logo";

type Mode = "login" | "registo";

const SOCIAL = [
  {
    id: "google",
    label: "Google",
    icon: (
      <svg viewBox="0 0 24 24" width="18" height="18"><path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.3-1.6 3.8-5.4 3.8-3.3 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.4 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"/></svg>
    )
  },
  {
    id: "facebook",
    label: "Facebook",
    icon: (
      <svg viewBox="0 0 24 24" width="18" height="18"><path fill="#1877F2" d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z"/></svg>
    )
  },
  {
    id: "discord",
    label: "Discord",
    icon: (
      <svg viewBox="0 0 24 24" width="18" height="18"><path fill="#5865F2" d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.4 18.4 0 0 0-5.5 0L8.6 3a19.7 19.7 0 0 0-4.9 1.4C.5 8.9-.3 13.3.1 17.7a19.9 19.9 0 0 0 6 3l1.3-2a12.9 12.9 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2a19.8 19.8 0 0 0 6-3c.5-5.1-.8-9.5-3.6-13.6zM8.5 15.3c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4zm7 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4z"/></svg>
    )
  }
] as const;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthView({ mode }: { mode: Mode }) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const shake = useAnimationControls();
  const supabase = useMemo(() => createClient(), []);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const isLogin = mode === "login";
  // Entrar com Google / Facebook / Discord: os botões só aparecem para os fornecedores ligados no Supabase
  const [providers, setProviders] = useState<string[]>([]);
  useEffect(() => {
    fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_ANON_KEY } })
      .then((r) => r.json())
      .then((j) => setProviders(SOCIAL.map((p) => p.id).filter((id) => j?.external?.[id])))
      .catch(() => setProviders([]));
  }, []);
  async function social(id: (typeof SOCIAL)[number]["id"]) {
    if (!supabase) return;
    setError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: id,
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` }
    });
    if (error) falhar("Não foi possível abrir o login. Tenta de novo.");
  }

  // para onde voltar depois de entrar (?next=, só caminhos deste site)
  const [next, setNext] = useState("/");
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const n = sp.get("next") || "/";
    setNext(n.startsWith("/") && !n.startsWith("//") ? n : "/");
    if (sp.get("confirmado")) setDone("Email confirmado. Já podes entrar.");
    if (sp.get("erro") === "link") setError("O link de confirmação expirou ou já foi usado. Entra ou cria a conta de novo.");
  }, []);

  async function falhar(msg: string) {
    setError(msg);
    if (!reduce) shake.start({ x: [0, -9, 9, -6, 6, 0], transition: { duration: 0.4 } });
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setDone(null);
    if (!EMAIL_RE.test(email)) return falhar("Esse email não parece válido.");
    if (password.length < 8) return falhar("A palavra-passe precisa de pelo menos 8 caracteres.");
    if (!supabase) return falhar("O login ainda está a ser configurado. Tenta daqui a pouco.");

    setLoading(true);
    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          setLoading(false);
          if (/not confirmed/i.test(error.message)) return falhar("Ainda não confirmaste o email. Abre o link que te enviámos (vê também o spam).");
          return falhar(/invalid/i.test(error.message) ? "Email ou palavra-passe errados." : error.message);
        }
        router.replace(next);
        router.refresh();
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          // o link do email volta para este site e para onde a pessoa estava
          options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` }
        });
        if (error) {
          setLoading(false);
          return falhar(/registered|already/i.test(error.message) ? "Já existe uma conta com este email." : error.message);
        }
        if (data.session) {
          router.replace(next);
          router.refresh();
        } else {
          setLoading(false);
          setDone(`Conta criada. Enviámos um link de confirmação para ${email} — abre-o para ativar a conta (vê também o spam).`);
        }
      }
    } catch {
      setLoading(false);
      falhar("Não foi possível concluir. Tenta de novo.");
    }
  }

  const ease = [0.22, 1, 0.36, 1] as [number, number, number, number];
  const container = {
    hidden: {},
    show: { transition: { staggerChildren: reduce ? 0 : 0.07, delayChildren: reduce ? 0 : 0.08 } }
  };
  const item = reduce
    ? { hidden: { opacity: 1 }, show: { opacity: 1 } }
    : { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.5, ease } } };

  return (
    <div className="relative mx-auto flex min-h-[calc(100vh-4rem)] max-w-5xl items-center px-4 py-10">
      {/* aurora de fundo, discreta */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(closest-side_at_25%_40%,rgba(46,91,255,.22),transparent),radial-gradient(closest-side_at_85%_85%,rgba(124,155,255,.1),transparent)]"
      />

      <motion.div
        initial={false}
        animate={shake}
        className="relative grid w-full overflow-hidden rounded-3xl border border-line bg-surface/80 shadow-card backdrop-blur-sm md:grid-cols-[1.05fr_1fr]"
      >
        {/* Painel da marca */}
        <motion.aside
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, ease }}
          className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-navy via-deep to-navy p-9 md:flex"
        >
          <span aria-hidden className="pointer-events-none absolute -bottom-10 -right-6 select-none font-display text-[13rem] font-extrabold leading-none text-white/[0.05]">
            闲
          </span>
          <div className="relative">
            <Logo size={36} />
          </div>
          <AuthShowcase />
          <div className="relative">
            <span className="chip border-royal/40 bg-royal/10 text-[11px] text-brand-300">Seu melhor site em Portugal pra achar produtos na China 🇵🇹</span>
            <h2 className="mt-4 font-display text-3xl font-black uppercase leading-[0.95] text-white">
              Busque,<br />compare,<br />compre fácil.
            </h2>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
              Busque produtos no Xianyu com tradução automática, preços convertidos em euro e compre direto pela HipoBuy.
            </p>
          </div>
        </motion.aside>

        {/* Formulário */}
        <div className="relative px-6 py-9 sm:px-10">
          <motion.div variants={container} initial="hidden" animate="show">
            <motion.div variants={item} className="flex items-center gap-2 md:hidden">
              <Logo size={32} />
            </motion.div>

            <motion.h1 variants={item} className="mt-5 font-display text-[1.7rem] font-bold tracking-tight text-white md:mt-0">
              {isLogin ? "Bem-vindo de volta" : "Criar a tua conta"}
            </motion.h1>
            <motion.p variants={item} className="mt-1.5 text-sm text-muted">
              {isLogin ? "Entra para continuares as tuas pesquisas e favoritos." : "Leva menos de um minuto. Só precisas de um email."}
            </motion.p>

            {done ? (
              <motion.div variants={item} className="mt-7 rounded-2xl border border-line bg-navy/50 p-5 text-sm text-ink">
                {done}
              </motion.div>
            ) : (
              <>
              {providers.length > 0 && (
                <div className="mt-7 space-y-2">
                  {SOCIAL.filter((p) => providers.includes(p.id)).map((p) => (
                    <button key={p.id} type="button" onClick={() => social(p.id)} className="btn btn-ghost w-full py-3">
                      <span aria-hidden className="grid h-5 w-5 place-items-center">{p.icon}</span>
                      Continuar com {p.label}
                    </button>
                  ))}
                  <p className="flex items-center gap-3 pt-2 text-xs text-faint before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
                    ou com email
                  </p>
                </div>
              )}
              <form onSubmit={onSubmit} noValidate className={`${providers.length > 0 ? "mt-4" : "mt-7"} space-y-4`}>
                <motion.label variants={item} className="block">
                  <span className="text-xs font-medium text-muted">Email</span>
                  <input
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="input mt-1.5"
                    placeholder="o.teu@email.pt"
                  />
                </motion.label>

                <motion.label variants={item} className="block">
                  <span className="text-xs font-medium text-muted">Palavra-passe</span>
                  <div className="relative mt-1.5">
                    <input
                      type={show ? "text" : "password"}
                      autoComplete={isLogin ? "current-password" : "new-password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="input pr-16"
                      placeholder={isLogin ? "a tua palavra-passe" : "mínimo 8 caracteres"}
                    />
                    <button
                      type="button"
                      onClick={() => setShow((s) => !s)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2.5 py-1 text-xs font-semibold text-faint transition-colors hover:text-ink"
                    >
                      {show ? "esconder" : "mostrar"}
                    </button>
                  </div>
                </motion.label>

                {error && (
                  <motion.p
                    initial={reduce ? false : { opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-sm text-[#FF8A8A]"
                  >
                    {error}
                  </motion.p>
                )}

                <motion.div variants={item}>
                  <motion.button
                    whileTap={reduce ? undefined : { scale: 0.985 }}
                    type="submit"
                    disabled={loading}
                    className="btn btn-primary w-full py-3 text-sm"
                  >
                    {loading ? "A entrar…" : isLogin ? "Entrar" : "Criar conta"}
                  </motion.button>
                </motion.div>
              </form>
              </>
            )}

            <motion.p variants={item} className="mt-6 text-sm text-muted">
              {isLogin ? (
                <>Ainda não tens conta?{" "}
                  <Link href={`/registo?next=${encodeURIComponent(next)}`} className="font-semibold text-brand-300 underline-offset-4 hover:text-brand-400 hover:underline">Criar conta</Link>
                </>
              ) : (
                <>Já tens conta?{" "}
                  <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-brand-300 underline-offset-4 hover:text-brand-400 hover:underline">Entrar</Link>
                </>
              )}
            </motion.p>
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
}
