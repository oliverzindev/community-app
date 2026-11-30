/*
 * Pesquisa por foto: o Gemini (Google) identifica o produto na imagem e devolve
 * os melhores termos de pesquisa para o Xianyu (em chinês) + um nome em PT.
 * Nenhum fornecedor oferece pesquisa por imagem dentro do Xianyu, por isso a
 * foto é convertida em palavras e segue pela pesquisa normal.
 * Chave: GEMINI_API_KEY (Vercel). Modelo opcional: GEMINI_MODEL.
 */
import "server-only";

export interface PhotoQuery {
  /** termos para pesquisar no Xianyu, em chinês simplificado */
  queryZh: string;
  /** nome curto do produto em português (PT-PT) */
  labelPt: string;
  /** a IA reconheceu um produto concreto? */
  found: boolean;
}

export class VisionError extends Error {
  code: string;
  /** detalhe técnico (status + mensagem da Google), nunca inclui a chave */
  detail?: string;
  constructor(code: string, message: string, detail?: string) {
    super(message);
    this.code = code;
    this.detail = detail;
  }
}

async function googleError(res: Response, model: string): Promise<string> {
  const t = await res.text().catch(() => "");
  let msg = t;
  try {
    msg = JSON.parse(t)?.error?.message || t;
  } catch { /* texto simples */ }
  return `HTTP ${res.status} (${model}): ${String(msg).slice(0, 200)}`;
}

export const visionConfigured = () => Boolean(process.env.GEMINI_API_KEY);

// "flash-latest" acompanha o modelo rápido atual; os outros ficam como reserva
const MODELS = [process.env.GEMINI_MODEL, "gemini-flash-latest", "gemini-2.5-flash", "gemini-2.0-flash"].filter(Boolean) as string[];

const PROMPT = `És um assistente de compras para o Xianyu (闲鱼), o mercado chinês de segunda mão.
Olha para a foto e identifica o produto principal.
Responde SÓ com JSON neste formato:
{"found": true|false, "label_pt": "...", "query_zh": "..."}
- label_pt: nome curto do produto em português de Portugal (marca + modelo + cor/variante se visíveis), máx. 60 caracteres.
- query_zh: 2 a 6 palavras de pesquisa em chinês simplificado, como um comprador chinês escreveria no Xianyu (marca e modelo como aparecem nos anúncios, ex.: "苹果 iPhone 15 Pro 蓝色", "任天堂 Switch OLED", "耐克 Air Jordan 4").
- Se a marca/modelo não for claro, descreve o tipo de produto e características visíveis (ex.: "复古 皮质 斜挎包 棕色").
- found=false só se não houver nenhum produto reconhecível na foto (ex.: paisagem, pessoa sem produto).`;

export async function photoToQuery(imageBase64: string, mimeType: string): Promise<PhotoQuery> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new VisionError("NO_KEY", "A pesquisa por foto ainda não está ligada.");

  let lastErr: VisionError | null = null;
  for (const model of MODELS) {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 25000);
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        signal: ac.signal,
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ inline_data: { mime_type: mimeType, data: imageBase64 } }, { text: PROMPT }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.2, maxOutputTokens: 300 }
        })
      });
      if (res.status === 404) {
        lastErr = new VisionError("MODEL", `Modelo ${model} indisponível`, await googleError(res, model));
        continue; // tenta o próximo modelo
      }
      if (res.status === 429) throw new VisionError("QUOTA", "Limite de pesquisas por foto atingido por agora. Tenta daqui a pouco.", await googleError(res, model));
      if (res.status === 400 || res.status === 403) {
        const detail = await googleError(res, model);
        if (/API key|API_KEY|permission|PERMISSION/i.test(detail)) throw new VisionError("BAD_KEY", "A chave do Gemini não é válida.", detail);
        throw new VisionError("BAD_IMAGE", "Não foi possível ler esta imagem. Experimenta outra foto.", detail);
      }
      if (res.status === 503 || res.status === 500) {
        // sobrecarga momentânea da Google: tenta o próximo modelo
        lastErr = new VisionError("PROVIDER", "O serviço de reconhecimento está sobrecarregado. Tenta de novo.", await googleError(res, model));
        continue;
      }
      if (!res.ok) throw new VisionError("PROVIDER", "O serviço de reconhecimento falhou. Tenta de novo.", await googleError(res, model));

      const json: any = await res.json();
      const text: string = (json?.candidates?.[0]?.content?.parts || []).map((p: any) => p?.text || "").join("");
      const parsed = JSON.parse(text.replace(/^```(?:json)?|```$/g, "").trim());
      const queryZh = String(parsed?.query_zh || "").trim().slice(0, 60);
      const labelPt = String(parsed?.label_pt || "").trim().slice(0, 80);
      return { queryZh, labelPt: labelPt || queryZh, found: Boolean(parsed?.found) && queryZh.length > 0 };
    } catch (e: any) {
      if (e instanceof VisionError) throw e;
      if (e?.name === "AbortError") throw new VisionError("TIMEOUT", "O reconhecimento demorou demasiado. Tenta de novo.");
      if (e instanceof SyntaxError) throw new VisionError("PROVIDER", "Não consegui perceber o produto nesta foto. Tenta outra.");
      throw new VisionError("NETWORK", "Sem ligação ao serviço de reconhecimento.");
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr || new VisionError("MODEL", "Nenhum modelo de reconhecimento disponível.");
}
