import { NextResponse } from "next/server";

/** Diagnóstico: diz só SE cada variável dos pagamentos existe (nunca o valor). */
export const dynamic = "force-dynamic";

export function GET() {
  const tem = (n: string) => Boolean((process.env[n] || "").trim());
  const key = process.env.STRIPE_SECRET_KEY || "";
  return NextResponse.json(
    {
      STRIPE_SECRET_KEY: tem("STRIPE_SECRET_KEY"),
      inicio: key.slice(0, 8), // só o tipo da chave (ex.: rk_live_), nunca o resto
      versao: (process.env.VERCEL_GIT_COMMIT_SHA || "").slice(0, 7),
      modo: key.startsWith("sk_test_") || key.startsWith("rk_test_") ? "teste" : key ? "real" : null,
      STRIPE_WEBHOOK_SECRET: tem("STRIPE_WEBHOOK_SECRET"),
      STRIPE_PRICE_PRO: tem("STRIPE_PRICE_PRO"),
      SUPABASE_SERVICE_ROLE_KEY: tem("SUPABASE_SERVICE_ROLE_KEY")
    },
    { headers: { "cache-control": "no-store" } }
  );
}
