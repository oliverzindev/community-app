"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { GOOGLE_CHAVE } from "@/components/SocialLogin";
import { caminhoSeguro } from "@/lib/caminho";

/**
 * Regresso do Google (response_type=id_token). O token vem no "#" do endereço,
 * que nunca chega ao servidor. Só é aceite se o "state" for o que este separador
 * guardou há menos de 10 minutos (protege contra alguém forçar o login na conta dele).
 */
export default function GoogleRetorno() {
  const feito = useRef(false);

  useEffect(() => {
    if (feito.current) return;
    feito.current = true;

    const params = new URLSearchParams(window.location.hash.slice(1));
    // tira o token do endereço e do histórico logo à entrada
    window.history.replaceState(null, "", "/auth/google");

    let guardado: { state?: string; nonce?: string; next?: string; t?: number } = {};
    try {
      guardado = JSON.parse(sessionStorage.getItem(GOOGLE_CHAVE) || "{}");
    } catch {}
    sessionStorage.removeItem(GOOGLE_CHAVE);

    const falhar = () => window.location.replace("/login?erro=google");
    const token = params.get("id_token");
    const state = params.get("state");
    const valido =
      token && state && guardado.state && guardado.nonce && state === guardado.state && Date.now() - (guardado.t || 0) < 10 * 60 * 1000;
    if (!valido) return falhar();

    const supabase = createClient();
    if (!supabase) return falhar();
    supabase.auth
      .signInWithIdToken({ provider: "google", token: token!, nonce: guardado.nonce! })
      .then(({ error }) => (error ? falhar() : window.location.replace(caminhoSeguro(guardado.next))))
      .catch(falhar);
  }, []);

  return (
    <main className="grid min-h-[60vh] place-items-center px-6 text-center">
      <p role="status" className="text-sm text-faint">A entrar com o Google…</p>
    </main>
  );
}
