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

// A Google retira modelos com frequência: em vez de nomes fixos, pergunta-se à
// API que modelos "flash" existem e usa-se o mais recente (cache 6 h).
const FALLBACK_MODELS = ["gemini-3.5-flash-lite", "gemini-3.8-flash"];
let modelCache: { at: number; models: string[] } | null = null;

const isLite = (name: string) => /flash-lite/.test(name);

function versionOf(name: string): number {
  const m = name.match(/gemini-(\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : 0;
}

async function availableModels(key: string): Promise<string[]> {
  if (modelCache && Date.now() - modelCache.at < 6 * 3600_000) return modelCache.models;
  let found: string[] = [];
  try {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", {
      headers: { "x-goog-api-key": key },
      signal: AbortSignal.timeout(5000)
    });
    if (res.ok) {
      const j: any = await res.json();
      found = (j?.models || [])
        .filter((m: any) => (m?.supportedGenerationMethods || []).includes("generateContent"))
        .map((m: any) => String(m?.name || "").replace(/^models\//, ""))
        // modelos estáveis; sem variantes de imagem/áudio/pré-visualização
        .filter((n: string) => /^gemini-[\d.]+-flash(-lite)?$/.test(n))
        // Flash-Lite primeiro (respostas em poucos segundos), depois Flash; o mais recente antes
        .sort((a: string, b: string) => Number(isLite(b)) - Number(isLite(a)) || versionOf(b) - versionOf(a));
      // basta o melhor Lite e o melhor Flash
      found = [found.find(isLite), found.find((n) => !isLite(n))].filter(Boolean) as string[];
    }
  } catch { /* usa a reserva */ }
  const models = [...new Set([process.env.GEMINI_MODEL, ...found, ...FALLBACK_MODELS].filter(Boolean) as string[])].slice(0, 4);
  modelCache = { at: Date.now(), models };
  return models;
}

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
  const MODELS = await availableModels(key);
  const started = Date.now();
  let thinking = true; // "low": raciocínio mínimo, resposta rápida
  for (let i = 0; i < MODELS.length; i++) {
    const model = MODELS[i];
    const left = 52000 - (Date.now() - started); // a rota tem 60 s no Vercel
    if (left < 5000) break;
    const ac = new AbortController();
    // cada modelo tem no máx. 20 s; se demorar, passa ao seguinte
    const timer = setTimeout(() => ac.abort(), Math.min(left, 20000));
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        signal: ac.signal,
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ inline_data: { mime_type: mimeType, data: imageBase64 } }, { text: PROMPT }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.2,
            maxOutputTokens: 2048, // o raciocínio interno também conta para este limite
            // Lite aceita "minimal" (quase sem raciocínio); os Flash 3.7+ só aceitam a partir de "low"
            ...(thinking ? { thinkingConfig: { thinkingLevel: isLite(model) ? "minimal" : "low" } } : {})
          }
        })
      });
      if (res.status === 404) {
        lastErr = new VisionError("MODEL", `Modelo ${model} indisponível`, await googleError(res, model));
        continue; // tenta o próximo modelo
      }
      if (res.status === 429) throw new VisionError("QUOTA", "Limite de pesquisas por foto atingido por agora. Tenta daqui a pouco.", await googleError(res, model));
      if (res.status === 400 || res.status === 403) {
        const detail = await googleError(res, model);
        if (thinking && /thinking/i.test(detail)) {
          thinking = false; // modelo sem suporte a thinkingLevel: repete sem ele
          i--;
          continue;
        }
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
      if (e?.name === "AbortError") {
        lastErr = new VisionError("TIMEOUT", "O reconhecimento demorou demasiado. Tenta de novo.", `modelos=${MODELS.join(",")} lento=${model} ${Date.now() - started}ms`);
        continue;
      }
      if (e instanceof SyntaxError) throw new VisionError("PROVIDER", "Não consegui perceber o produto nesta foto. Tenta outra.");
      throw new VisionError("NETWORK", "Sem ligação ao serviço de reconhecimento.");
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr || new VisionError("MODEL", "Nenhum modelo de reconhecimento disponível.");
}
