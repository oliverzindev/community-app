import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/*
 * Portão privado do site (password partilhada).
 * Enquanto SITE_PASSWORD não estiver definido no servidor, o portão está
 * DESLIGADO (o site funciona normalmente) — assim nunca te trancas fora antes
 * de definir a password. Depois de definires SITE_PASSWORD no Vercel, todas as
 * páginas (e a /api/search) exigem a password; só ficam abertas as rotas que a
 * extensão precisa (/api/xianyu-detalhe, /api/rate) e a própria entrada.
 */
const ABERTAS = ["/login", "/api/auth", "/api/xianyu-detalhe", "/api/rate"];

async function tokenEsperado(pw: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("cr-gate:" + pw));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function middleware(req: NextRequest) {
  const pw = process.env.SITE_PASSWORD;
  if (!pw) return NextResponse.next(); // portão desligado até definires a password

  const { pathname } = req.nextUrl;
  if (ABERTAS.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
    return NextResponse.next();
  }

  const cookie = req.cookies.get("cr_gate")?.value;
  if (cookie && cookie === (await tokenEsperado(pw))) return NextResponse.next();

  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.searchParams.set("next", pathname + (req.nextUrl.search || ""));
  return NextResponse.redirect(url);
}

export const config = {
  // tudo menos ficheiros estáticos do Next e o favicon
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons/|robots.txt|sitemap.xml).*)"]
};
