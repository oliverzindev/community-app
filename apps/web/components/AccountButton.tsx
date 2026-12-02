"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useAccount, periodo } from "./Account";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { createClient } from "@/lib/supabase/client";
import { IconUser } from "./icons";

/** Ícone de conta na barra: "Entrar" quando deslogado; inicial + menu "Sair" quando logado. */
export function AccountButton() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const { quota } = useAccount();
  const [email, setEmail] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => setEmail(session?.user?.email ?? null));
    return () => sub.subscription.unsubscribe();
  }, [supabase]);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  async function sair() {
    if (supabase) await supabase.auth.signOut();
    setEmail(null);
    setOpen(false);
    router.replace("/");
    router.refresh();
  }

  if (!email) {
    return (
      <Link href="/login" aria-label="Entrar" className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface2/60 text-muted hover:text-white">
        <IconUser size={18} />
      </Link>
    );
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="A tua conta"
        aria-expanded={open}
        className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-b from-brand-500 to-brand-700 text-sm font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,.3),0_6px_14px_-6px_rgba(46,91,255,.8)] transition-transform active:scale-95"
      >
        {email[0]?.toUpperCase() || "?"}
      </button>
      <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: -6, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -4, scale: 0.98 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          style={{ transformOrigin: "top right" }}
          className="absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-xl border border-line bg-surface/95 shadow-lift backdrop-blur-md"
        >
          <p className="truncate border-b border-line px-4 py-3 text-xs text-muted">{email}</p>
          {quota && !quota.is_admin && (
            <p className="border-b border-line px-4 py-2.5 text-xs text-muted">
              Plano {quota.plan_name}: {quota.remaining} de {quota.limit} pesquisas {periodo(quota)}
            </p>
          )}
          {quota?.is_admin && (
            <Link href="/admin" onClick={() => setOpen(false)} className="block w-full border-b border-line px-4 py-3 text-left text-sm text-ink transition-colors hover:bg-surface2">
              Painel de admin
            </Link>
          )}
          <button onClick={sair} className="w-full px-4 py-3 text-left text-sm text-ink transition-colors hover:bg-surface2">
            Sair
          </button>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
}
