/*
 * Portão privado — entrar/sair.
 * POST { password }  → se bater com SITE_PASSWORD, grava cookie httpOnly (cr_gate).
 * DELETE             → sai (apaga o cookie).
 */
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function tokenEsperado(pw: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("cr-gate:" + pw));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function POST(req: Request) {
  const pw = process.env.SITE_PASSWORD;
  if (!pw) return NextResponse.json({ ok: true, aberto: true }); // portão desligado

  let body: any = {};
  try { body = await req.json(); } catch {}
  const dada = String(body?.password || "");
  if (dada !== pw) {
    return NextResponse.json({ ok: false, error: "Password errada." }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set("cr_gate", await tokenEsperado(pw), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30 // 30 dias
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set("cr_gate", "", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 0 });
  return res;
}
