/*
 * POST /api/pesquisa-foto  { image: "<base64 sem prefixo>", mime: "image/jpeg" }
 * → { ok, labelPt, queryZh }  (o site depois corre a pesquisa normal com queryZh)
 * A imagem não é guardada: vai só ao Gemini para ser reconhecida.
 */
import { NextResponse } from "next/server";
import { photoToQuery, visionConfigured, VisionError } from "@/lib/server/vision";
import { currentUser, userIsPro } from "@/lib/server/account";
import { dentroDoLimite, MUITOS_PEDIDOS } from "@/lib/server/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_B64 = 3_000_000; // ~2,2 MB de imagem; o site já comprime antes de enviar
const MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);

function fail(code: string, error: string, status: number, detail?: string) {
  if (detail) console.error("[pesquisa-foto]", code, detail);
  return NextResponse.json({ ok: false, code, error, detail }, { status, headers: { "cache-control": "no-store" } });
}

export async function POST(req: Request) {
  if (!visionConfigured()) return fail("NO_KEY", "A pesquisa por foto ainda não está ligada.", 503);
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return fail("AUTH_REQUIRED", "Entra na tua conta para pesquisar por foto.", 401);
  if (!(await userIsPro(supabase))) return fail("PRO_REQUIRED", "A pesquisa por foto é do plano Pro.", 403);
  if (!(await dentroDoLimite(supabase, "foto", { uid: user.id }))) return fail("RATE_LIMIT", MUITOS_PEDIDOS, 429);

  let body: any;
  try {
    body = await req.json();
  } catch {
    return fail("BAD_REQUEST", "Pedido inválido.", 400);
  }
  const image = typeof body?.image === "string" ? body.image.replace(/^data:[^,]+,/, "") : "";
  const mime = MIMES.has(body?.mime) ? body.mime : "image/jpeg";
  if (!image || image.length < 100) return fail("BAD_IMAGE", "Falta a imagem.", 400);
  if (image.length > MAX_B64) return fail("TOO_BIG", "A imagem é demasiado grande.", 413);

  try {
    const r = await photoToQuery(image, mime);
    if (!r.found) return fail("NOT_FOUND", "Não reconheci nenhum produto nesta foto. Experimenta uma foto mais próxima do produto.", 422);
    return NextResponse.json({ ok: true, labelPt: r.labelPt, queryZh: r.queryZh }, { headers: { "cache-control": "no-store" } });
  } catch (e: any) {
    const ve = e instanceof VisionError ? e : new VisionError("UNKNOWN", "Erro no reconhecimento da foto.");
    const status = ve.code === "QUOTA" ? 429 : ve.code === "TIMEOUT" ? 504 : ve.code === "BAD_IMAGE" ? 400 : 502;
    return fail(ve.code, ve.message, status, ve.detail);
  }
}
