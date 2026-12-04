"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@/lib/supabase/config";

export const SOCIAL = [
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

type ProviderId = (typeof SOCIAL)[number]["id"];

/** Fornecedores ligados no Supabase (só esses mostram botão). Guardado para não pedir de novo. */
let cache: string[] | null = null;
export function useProviders() {
  const [providers, setProviders] = useState<string[]>(cache ?? []);
  useEffect(() => {
    if (cache) return;
    fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_ANON_KEY } })
      .then((r) => r.json())
      .then((j) => {
        cache = SOCIAL.map((p) => p.id).filter((id) => j?.external?.[id]);
        setProviders(cache);
      })
      .catch(() => setProviders([]));
  }, []);
  return providers;
}

/** Botões "Continuar com Google / Discord" usados na janela que pede login. */
export function SocialButtons({ next }: { next: string }) {
  const supabase = useMemo(() => createClient(), []);
  const providers = useProviders();
  const [erro, setErro] = useState<string | null>(null);
  const [aAbrir, setAAbrir] = useState<ProviderId | null>(null);

  async function entrar(id: ProviderId) {
    if (!supabase) return setErro("O login ainda está a ser configurado.");
    setErro(null);
    setAAbrir(id);
    const safe = caminhoSeguro(next);
    if (id === "google" && googleDireto()) return iniciarGoogle(safe);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: id,
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(safe)}` }
    });
    if (error) {
      setAAbrir(null);
      setErro("Não foi possível abrir o login. Tenta de novo.");
    }
  }

  const lista = SOCIAL.filter((p) => p.id !== "facebook" && providers.includes(p.id));
  if (!lista.length) return null;
  return (
    <div className="space-y-2">
      {lista.map((p) => (
        <button key={p.id} type="button" disabled={!!aAbrir} onClick={() => entrar(p.id)} className="btn btn-ghost w-full py-3">
          <span aria-hidden className="grid h-5 w-5 place-items-center">{p.icon}</span>
          {aAbrir === p.id ? "A abrir…" : `Continuar com ${p.label}`}
        </button>
      ))}
      {erro && <p role="alert" className="text-sm text-rose-300">{erro}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Google sem passar pelo supabase.co                                    */
/* O botão é o do site. O Google devolve a pessoa a /auth/google, neste   */
/* domínio, com um id_token; essa página confere o "state" e entrega o    */
/* token à Supabase (signInWithIdToken) com o nonce original. Por isso a  */
/* janela do Google mostra communityrep.pt e não o endereço da Supabase.  */
/* Sem NEXT_PUBLIC_GOOGLE_CLIENT_ID, ou num endereço que não está         */
/* registado no Google, usa o login antigo (OAuth da Supabase).           */
/* ------------------------------------------------------------------ */

// ID público do cliente OAuth "Community Rep Web" (Google Cloud, projeto community-rep)
export const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";
// endereços com /auth/google registado como URI de redirecionamento no Google
const ORIGENS_GOOGLE = ["https://www.communityrep.pt", "https://community-app-gules-beta.vercel.app", "http://localhost:3100"];
export const GOOGLE_CHAVE = "cr_google_login";

export const caminhoSeguro = (n: string | null | undefined) => {
  const v = n || "/";
  return v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : "/";
};

export const googleDireto = () => Boolean(GOOGLE_CLIENT_ID) && typeof window !== "undefined" && ORIGENS_GOOGLE.includes(window.location.origin);

function aleatorio() {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sha256hex(t: string) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return Array.from(new Uint8Array(h)).map((x) => x.toString(16).padStart(2, "0")).join("");
}

/** Leva a pessoa à escolha de conta do Google. Volta a /auth/google neste site. */
export async function iniciarGoogle(next: string) {
  const state = aleatorio();
  const nonce = aleatorio();
  sessionStorage.setItem(GOOGLE_CHAVE, JSON.stringify({ state, nonce, next: caminhoSeguro(next), t: Date.now() }));
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.searchParams.set("client_id", GOOGLE_CLIENT_ID);
  u.searchParams.set("redirect_uri", `${window.location.origin}/auth/google`);
  u.searchParams.set("response_type", "id_token");
  u.searchParams.set("scope", "openid email profile");
  u.searchParams.set("nonce", await sha256hex(nonce));
  u.searchParams.set("state", state);
  u.searchParams.set("prompt", "select_account");
  window.location.assign(u.toString());
}
