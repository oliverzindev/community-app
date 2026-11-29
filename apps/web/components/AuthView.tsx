"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, useAnimationControls, useReducedMotion } from "framer-motion";
import { createClient } from "@/lib/supabase/client";

type Mode = "login" | "registo";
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
          return falhar(/invalid/i.test(error.message) ? "Email ou palavra-passe errados." : error.message);
        }
        router.replace("/");
        router.refresh();
      } else {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) {
          setLoading(false);
          return falhar(/registered|already/i.test(error.message) ? "Já existe uma conta com este email." : error.message);
        }
        if (data.session) {
          router.replace("/");
          router.refresh();
        } else {
          setLoading(false);
          setDone("Conta criada. Confirma no email que te enviámos para entrares.");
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
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-24 top-10 h-72 w-72 rounded-full bg-royal/25 blur-[90px]" />
        <div className="absolute -right-10 bottom-0 h-72 w-72 rounded-full bg-[#F6C915]/10 blur-[100px]" />
      </div>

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
          <div className="relative flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-royal font-display text-sm font-bold text-white shadow-[0_0_0_1px_rgba(255,255,255,.12)]">CR</span>
            <span className="font-display text-lg font-bold tracking-tight text-white">Community Rep</span>
          </div>
          <div className="relative">
            <h2 className="font-display text-3xl font-bold leading-[1.1] tracking-tight text-white">
              Compra na China,<br />em português.
            </h2>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
              Pesquisa o Xianyu sem complicações e encomenda pela HipoBuy — preços já em euros, do teu lado.
            </p>
            <div className="mt-7 flex items-center gap-2 text-xs text-faint">
              <span className="h-1.5 w-1.5 rounded-full bg-[#F6C915]" />
              Feito para a comunidade lusófona
            </div>
          </div>
        </motion.aside>

        {/* Formulário */}
        <div className="relative px-6 py-9 sm:px-10">
          <motion.div variants={container} initial="hidden" animate="show">
            <motion.div variants={item} className="flex items-center gap-2 md:hidden">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-royal font-display text-xs font-bold text-white">CR</span>
              <span className="font-display text-base font-bold text-white">Community Rep</span>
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
              <form onSubmit={onSubmit} noValidate className="mt-7 space-y-4">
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
            )}

            <motion.p variants={item} className="mt-6 text-sm text-muted">
              {isLogin ? (
                <>Ainda não tens conta?{" "}
                  <Link href="/registo" className="font-semibold text-brand-300 underline-offset-4 hover:text-brand-400 hover:underline">Criar conta</Link>
                </>
              ) : (
                <>Já tens conta?{" "}
                  <Link href="/login" className="font-semibold text-brand-300 underline-offset-4 hover:text-brand-400 hover:underline">Entrar</Link>
                </>
              )}
            </motion.p>
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
}
