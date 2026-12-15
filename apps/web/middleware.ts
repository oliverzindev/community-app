import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_URL, SUPABASE_ANON_KEY, supabaseReady } from "@/lib/supabase/config";

/*
 * 1) Renova a sessão do Supabase a cada pedido (o site é aberto; o login é opcional).
 * 2) Camada extra para a área de admin: /admin e /api/admin/* só passam com sessão de um admin;
 *    para os outros respondem 404, como se não existissem.
 *
 * Isto é uma barreira a mais, não a única: cada rota volta a verificar a conta e o plano no servidor,
 * e a base de dados (RLS + funções com is_admin) recusa sozinha quem não tem permissão.
 */
const isAdminPath = (p: string) => p === "/admin" || p.startsWith("/admin/") || p.startsWith("/api/admin");

function notFound(req: NextRequest) {
  if (req.nextUrl.pathname.startsWith("/api/")) return NextResponse.json({ ok: false }, { status: 404 });
  // reescreve para um caminho que não existe: mostra a página 404 normal do site, com estado 404
  return NextResponse.rewrite(new URL("/__nao-existe", req.url), { status: 404 });
}

// Endereço antigo da Vercel: as páginas passam para o domínio próprio.
// A API continua a responder nos dois (a extensão pode ainda usar o antigo).
const HOST_ANTIGO = "community-app-gules-beta.vercel.app";
const SITE = "https://www.communityrep.pt";
// Desligado a 15 dez 2026: o .PT removeu o communityrep.pt (falta de prova dos dados do titular).
// Enquanto não houver domínio próprio, o site abre pelo endereço da Vercel. Voltar a true quando houver.
const REDIRECIONAR_PARA_DOMINIO = false;

export async function middleware(req: NextRequest) {
  const host = (req.headers.get("host") || "").toLowerCase();
  if (REDIRECIONAR_PARA_DOMINIO && host === HOST_ANTIGO && !req.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.redirect(SITE + req.nextUrl.pathname + req.nextUrl.search, 308);
  }

  // /FAQ, /Faq, /suporte (endereço antigo) → /faq
  const p = req.nextUrl.pathname;
  if (/^\/(faq|suporte)\/?$/i.test(p) && p !== "/faq") {
    const u = req.nextUrl.clone();
    u.pathname = "/faq";
    return NextResponse.redirect(u, 308);
  }

  const adminArea = isAdminPath(req.nextUrl.pathname);
  if (!supabaseReady) return adminArea ? notFound(req) : NextResponse.next();

  const res = NextResponse.next({ request: req });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return req.cookies.getAll();
      },
      setAll(list) {
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      }
    }
  });
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (adminArea) {
    if (!user) return notFound(req);
    const { data: admin, error } = await supabase.rpc("is_admin");
    // "não é admin" → 404 à porta; se a verificação falhar (rede), deixa passar: a página e a API
    // voltam a confirmar o admin no servidor, por isso nunca abre a quem não deve
    if (!error && admin !== true) return notFound(req);
  }
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons/|robots.txt|sitemap.xml|batches/).*)"]
};
