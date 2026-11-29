"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { IconUser } from "./icons";

/** Ícone de conta na barra: "Entrar" quando deslogado; inicial + menu "Sair" quando logado. */
export function AccountButton() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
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
        className="grid h-10 w-10 place-items-center rounded-full bg-royal text-sm font-bold text-white transition-transform active:scale-95"
      >
        {email[0]?.toUpperCase() || "?"}
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-xl border border-line bg-surface shadow-card">
          <p className="truncate border-b border-line px-4 py-3 text-xs text-muted">{email}</p>
          <button onClick={sair} className="w-full px-4 py-3 text-left text-sm text-ink transition-colors hover:bg-surface2">
            Sair
          </button>
        </div>
      )}
    </div>
  );
}
