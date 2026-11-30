/**
 * Reduz a foto no próprio dispositivo antes de a enviar (máx. 1024 px, JPEG):
 * envio rápido mesmo em dados móveis e abaixo do limite de pedidos do Vercel.
 */
export async function compressImage(file: File, maxSide = 1024): Promise<{ base64: string; mime: string; previewUrl: string }> {
  if (!file.type.startsWith("image/")) throw new Error("NOT_IMAGE");
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error("UNREADABLE");
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("UNREADABLE");
  ctx.fillStyle = "#fff"; // PNG transparente → fundo branco
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();
  const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
  return { base64: dataUrl.slice(dataUrl.indexOf(",") + 1), mime: "image/jpeg", previewUrl: dataUrl };
}

export interface PhotoSearchResult {
  ok: boolean;
  labelPt?: string;
  queryZh?: string;
  error?: string;
  code?: string;
}

export async function identifyPhoto(base64: string, mime: string, signal?: AbortSignal): Promise<PhotoSearchResult> {
  try {
    const res = await fetch("/api/pesquisa-foto", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ image: base64, mime }),
      signal
    });
    return (await res.json()) as PhotoSearchResult;
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    return { ok: false, code: "NETWORK", error: "Sem ligação. Verifica a internet e tenta de novo." };
  }
}
