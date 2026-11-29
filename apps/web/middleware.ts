import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_URL, SUPABASE_ANON_KEY, supabaseReady } from "@/lib/supabase/config";

/*
 * Renova a sessão do Supabase a cada pedido (não bloqueia nada — o site é
 * aberto; o login é opcional). Se o Supabase ainda não estiver configurado,
 * não faz nada.
 */
export async function middleware(req: NextRequest) {
  if (!supabaseReady) return NextResponse.next();

  let res = NextResponse.next({ request: req });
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
  await supabase.auth.getUser();
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons/|robots.txt|sitemap.xml).*)"]
};
