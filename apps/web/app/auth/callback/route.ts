import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/**
 * Destino do link de confirmação do email (e de recuperação de senha).
 * Aceita os dois formatos do Supabase: ?code= (PKCE) e ?token_hash=&type=.
 * Depois volta para onde a pessoa estava (?next=, só caminhos deste site).
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const nextRaw = url.searchParams.get("next") || "/";
  const next = nextRaw.startsWith("/") && !nextRaw.startsWith("//") ? nextRaw : "/";
  const supabase = createClient();
  let ok = false;
  if (supabase) {
    const code = url.searchParams.get("code");
    const tokenHash = url.searchParams.get("token_hash");
    const type = url.searchParams.get("type") as EmailOtpType | null;
    if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
    else if (tokenHash && type) ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;
  }
  const dest = new URL(ok ? next : "/login", url.origin);
  dest.searchParams.set(ok ? "confirmado" : "erro", ok ? "1" : "link");
  return NextResponse.redirect(dest);
}
