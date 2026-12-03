/*
 * Funções de IA do plano Pro, para um anúncio do Xianyu:
 *  1) análise de risco (Gemini lê o anúncio traduzido e o perfil do vendedor);
 *  2) preço final até Portugal: produto + portes na China + frete real da HipoBuy
 *     (API pública da calculadora deles, pelo peso que a IA estima) + impostos.
 * Resultado em cache por anúncio (6 h) para não repetir custos.
 */
import "server-only";
import type { ProductDetail } from "@community/shared";
import { availableModels } from "./vision";
import { getRate } from "./exchange";
import { HIPO_CATEGORIES, hipoCategoryLabel, isHipoCategory } from "../hipobuy-categories";

export type Risco = "baixo" | "medio" | "alto";
export type TipoAduaneiro = "eletronica" | "roupa" | "calcado" | "mala" | "brinquedo" | "cosmetica" | "outro";

export interface AiAnalysis {
  risco: Risco;
  resumo: string;
  estado: string;
  alertas: string[];
  positivos: string[];
  pesoG: number;
  /** medidas estimadas da embalagem para envio (cm) */
  dimCm: Dim | null;
  tipo: TipoAduaneiro;
  /** categoria de produto da HipoBuy (decide que linhas aceitam o envio) */
  categoriaHipo: string | null;
}

export interface Dim { c: number; l: number; a: number }

export interface FreightLine {
  name: string;
  /** "DHL" ou "DPD" */
  carrier: "DHL" | "DPD";
  via: "Avião" | "Terra" | "Avião + terra";
  days: string;
  /** preço atual na HipoBuy (com o desconto em vigor) */
  shipEur: number;
  /** preço sem desconto, como a HipoBuy mostra riscado */
  originalEur: number | null;
  /** "Tax free" / "Prepaid Duty" → impostos já incluídos; "Duties Payable" → pagos à chegada */
  impostos: "incluidos" | "destinatario";
  impostosLabel: string;
  /** peso que a linha cobra (g): o maior entre o real, o volumétrico e o mínimo da linha */
  cobradoG: number;
  /** peso volumétrico (g) segundo o coeficiente desta linha, se houver medidas */
  volumetricoG: number | null;
}

export interface CostLine extends FreightLine {
  /** impostos a pagar à chegada (só nas linhas "destinatario") */
  impostosChegadaEur: number;
  totalEur: number;
}

export interface FinalCost {
  itemEur: number;
  chinaPostEur: number;
  pesoG: number;
  dimCm: Dim | null;
  /** categoria HipoBuy usada no cálculo (código e rótulo) */
  categoria: { code: string; label: string } | null;
  /** linhas DHL/DPD que a HipoBuy recusa para esta categoria/pacote, com o motivo */
  bloqueadas: { name: string; carrier: "DHL" | "DPD"; motivo: string }[];
  /** linhas DHL e DPD da HipoBuy para Portugal, da mais barata (total) para a mais cara */
  lines: CostLine[];
}

export interface AiProductResult {
  /** porque é que a avaliação falhou (para diagnóstico), ex.: "gemini-2.5-flash: 429" */
  aiError?: string;
  analysis: AiAnalysis | null;
  cost: FinalCost | null;
  at: number;
}

const cache = new Map<string, AiProductResult>();
const TTL = 6 * 3600_000;
const round2 = (n: number) => Math.round(n * 100) / 100;
const ceil2 = (n: number) => Math.ceil(n * 100 - 1e-9) / 100;

/* ---------------- frete HipoBuy ---------------- */

const freightCache = new Map<string, { at: number; res: FreightResult }>();

/** Linhas de envio da HipoBuy para Portugal para este peso (g), já com o desconto em vigor. */
export interface FreightResult {
  lines: FreightLine[];
  bloqueadas: { name: string; carrier: "DHL" | "DPD"; motivo: string }[];
}

function motivoPt(r: string): string {
  if (/prohibited/i.test(r)) return "Não aceita este tipo de produto";
  if (/exceeds the maximum/i.test(r)) return "Pacote acima do limite da linha";
  if (/below the minimum/i.test(r)) return "Pacote abaixo do mínimo da linha";
  if (/size|dimension|length/i.test(r)) return "Medidas acima do limite da linha";
  return r ? r.slice(0, 80) : "Indisponível";
}

export async function hipobuyFreight(weightG: number, dim?: Dim | null, categorias: string[] = []): Promise<FreightResult> {
  const w = Math.max(100, Math.ceil(weightG / 100) * 100);
  const d = dim ? { length: String(Math.ceil(dim.c)), width: String(Math.ceil(dim.l)), high: String(Math.ceil(dim.a)) } : { length: "", width: "", high: "" };
  const cats = categorias.filter(isHipoCategory);
  const ck = `${w}|${d.length}x${d.width}x${d.high}|${cats.join(",")}`;
  const hit = freightCache.get(ck);
  if (hit && Date.now() - hit.at < 3600_000) return hit.res;
  const res = await fetch("https://hipobuy.com/clientapi/logistics/estimate/international2", {
    method: "POST",
    headers: { "content-type": "application/json", "hipobuy-client-type": "WEB", environment: "WEB_H5", lang: "pt_PT", currency: "EUR" },
    body: JSON.stringify({ categoryList: cats, country: "PT", ...d, weight: w }),
    signal: AbortSignal.timeout(9000)
  });
  if (!res.ok) throw new Error(`hipobuy ${res.status}`);
  const j: any = await res.json();
  const all: any[] = (Array.isArray(j?.result) ? j.result : []).filter((x: any) => x?.isShow !== false);
  const carrierOf = (name: string): "DHL" | "DPD" | null => (/CTT/i.test(name) ? null : /DHL/i.test(name) ? "DHL" : /DPD/i.test(name) ? "DPD" : null);
  const bloqueadas = all
    .filter((x) => !x?.isCarriable && carrierOf(String(x?.name || "")))
    .map((x) => ({ name: String(x.name).trim(), carrier: carrierOf(String(x.name))!, motivo: motivoPt(String(x.rejectReason || "")) }));
  const lines: FreightLine[] = all
    .filter((x: any) => x?.isCarriable)
    .map((x: any): FreightLine | null => {
      const name = String(x.name || "").trim();
      // só DHL e DPD (sem CTT), como pedido
      if (/CTT/i.test(name)) return null;
      const carrier = /DHL/i.test(name) ? "DHL" : /DPD/i.test(name) ? "DPD" : null;
      if (!carrier) return null;
      const price = Number(x.estTotalExpressCostDiscount ?? x.estTotalExpressCost);
      const original = Number(x.estTotalExpressCost);
      const tariff = String(x.tariff ?? "");
      const tipo = String(x.shippingType || "").toLowerCase();
      return {
        name,
        carrier,
        via: tipo.includes("air") && tipo.includes("land") ? "Avião + terra" : tipo.includes("land") ? "Terra" : "Avião",
        days: x.minDeliveredDays && x.maxDeliveredDays ? `${x.minDeliveredDays} a ${x.maxDeliveredDays} dias úteis` : "",
        shipEur: round2(price),
        originalEur: Number.isFinite(original) && original > price + 0.009 ? round2(original) : null,
        // 2 = Tax free, 6 = Prepaid Duty (impostos pagos pela linha); 5 = pagos pelo destinatário
        impostos: tariff === "5" ? "destinatario" : "incluidos",
        impostosLabel: tariff === "6" ? "Impostos pré-pagos" : tariff === "5" ? "Impostos pagos à chegada" : "Isento de impostos",
        cobradoG: Number(x.calcWeight) > 0 ? Number(x.calcWeight) : w,
        volumetricoG: Number(x.volumeWeight) > 0 ? Number(x.volumeWeight) : null
      };
    })
    .filter((l: FreightLine | null): l is FreightLine => !!l && Number.isFinite(l.shipEur) && l.shipEur > 0);
  const out: FreightResult = { lines, bloqueadas };
  freightCache.set(ck, { at: Date.now(), res: out });
  return out;
}

/* ---------------- impostos (regras desde 1 jul 2026) ---------------- */

/** Taxa de direitos aduaneiros aproximada por tipo, só para encomendas acima de 150 €. */
const DIREITOS: Record<TipoAduaneiro, number> = {
  eletronica: 0,
  roupa: 0.12,
  calcado: 0.17,
  mala: 0.03,
  brinquedo: 0,
  cosmetica: 0,
  outro: 0.04
};

export function finalCost(
  itemEur: number,
  chinaPostEur: number,
  pesoG: number,
  tipo: TipoAduaneiro,
  freight: FreightResult,
  dimCm: Dim | null = null,
  categoria: string | null = null
): FinalCost {
  const lines = freight.lines;
  const base = itemEur + chinaPostEur;
  const out: CostLine[] = lines.map((l) => {
    let chegada = 0;
    if (l.impostos === "destinatario") {
      const valor = base + l.shipEur; // valor aduaneiro: mercadoria + transporte
      const direitos = itemEur <= 150 ? 3 : valor * DIREITOS[tipo]; // até 150 €: 3 € por tipo de produto
      chegada = direitos + (valor + direitos) * 0.23; // + IVA 23%
    }
    return { ...l, impostosChegadaEur: round2(chegada), totalEur: round2(base + l.shipEur + chegada) };
  });
  out.sort((a, b) => a.totalEur - b.totalEur);
  return {
    itemEur: round2(itemEur),
    chinaPostEur: round2(chinaPostEur),
    pesoG,
    dimCm,
    categoria: categoria ? { code: categoria, label: hipoCategoryLabel(categoria) } : null,
    bloqueadas: freight.bloqueadas,
    lines: out
  };
}

/* ---------------- análise com Gemini ---------------- */

const PROMPT = `És um especialista em compras no Xianyu (闲鱼, mercado chinês de segunda mão) a ajudar um comprador em Portugal.
Analisa o anúncio abaixo e responde SÓ com JSON:
{"risco":"baixo"|"medio"|"alto","resumo":"...","estado":"...","alertas":["..."],"positivos":["..."],"peso_g":number,"dim_cm":[comprimento,largura,altura],"tipo":"eletronica"|"roupa"|"calcado"|"mala"|"brinquedo"|"cosmetica"|"outro","categoria_hipobuy":"CÓDIGO"}
Regras:
- Português de Portugal, frases curtas e concretas. resumo: máx. 2 frases. estado: o estado real do produto segundo a descrição (ex.: "Usado, ecrã com risco ligeiro, bateria 86%").
- alertas (0 a 4): sinais de risco REAIS no anúncio, por exemplo: réplica/imitação (高仿, 复刻, A货, 1:1, 原单, 莆田), "sem devoluções" (不退不换), defeitos, peças trocadas, bloqueio de conta/iCloud, preço muito abaixo do normal, descrição vaga, conta recente ou pouco crédito, poucas vendas, resposta lenta.
- positivos (0 a 4): pontos a favor reais (nota fiscal/发票, caixa e acessórios, vendedor com crédito alto e muitas vendas, verificação, fotos reais).
- Não inventes nada que não esteja no anúncio. Se não houver dados, diz isso.
- risco: "alto" se houver sinais de réplica, bloqueio ou burla; "medio" com dúvidas importantes; "baixo" se o anúncio e o vendedor forem consistentes.
- peso_g: peso estimado do produto JÁ EMBALADO para envio internacional, em gramas (ex.: telemóvel com caixa ~500, ténis com caixa ~1500, casaco ~1000, consola ~2500).
- dim_cm: medidas da caixa de envio em cm (comprimento, largura, altura), com a embalagem que a HipoBuy usaria (ex.: telemóvel com caixa ~20×12×8, ténis com caixa ~35×24×13, casaco dobrado em saco ~35×30×8, consola ~45×35×15). Se o anúncio disser que é sem caixa, usa uma embalagem justa.
- tipo: categoria para alfândega.
- categoria_hipobuy: escolhe UM código da lista de categorias da HipoBuy abaixo, o que melhor descreve o produto (marca, se tem bateria, se é líquido…). Telemóveis → ELECTRONICS_CELL_PHONE; portáteis → HIGH_VALUE_PRODUCTS_LAPTOP; auriculares Bluetooth → "ELECTRONICS_Wireless Bluetooth hea"; ténis Nike/Adidas → SHOES_INTERNATIONAL_BRAND; roupa sem marca → CLOTHING_ACCESSORIES_COMMON_GOODS; smartwatch → WATCHES_BUILT-IN_BATTERY_MAGNETISM; consolas e eletrónicos com bateria → ELECTRONICS_BUILT-IN_BATTERY_MAGNETISM.

CATEGORIAS HIPOBUY (código = descrição):
${HIPO_CATEGORIES.map((g) => `${g.label}: ${g.children.map(([c, l]) => `${c} = ${l}`).join("; ")}`).join("\n")}`;

function anuncioTexto(item: ProductDetail, itemEur: number | null): string {
  const s = item.seller;
  const linhas = [
    `Título: ${item.title}${item.titlePt ? ` (PT: ${item.titlePt})` : ""}`,
    `Preço: ¥${item.priceCny ?? "?"}${itemEur ? ` (≈ ${itemEur.toFixed(2)} €)` : ""}${item.originalPriceCny ? `; preço original indicado ¥${item.originalPriceCny}` : ""}`,
    item.specs.length ? `Especificações: ${item.specs.map((x) => `${x.labelPt || x.label}: ${x.valuePt || x.value}`).join("; ")}` : "",
    item.tags.length ? `Etiquetas: ${item.tags.map((t) => t.textPt || t.text).join(", ")}` : "",
    `Descrição (original): ${item.desc.slice(0, 2500)}`,
    item.descPt ? `Descrição (tradução): ${item.descPt.slice(0, 2500)}` : "",
    s
      ? `Vendedor: ${s.nick}; registado há ${s.regDays ?? "?"} dias; vendas ${s.soldCount ?? "?"}; anúncios ${s.itemCount ?? "?"}; crédito ${s.creditText || s.creditLevel || "?"}; taxa de resposta ${s.replyRate || "?"}; verificado ${s.verified ? "sim" : "não"}`
      : "Vendedor: sem dados",
    `Visualizações ${item.views ?? "?"}; interessados ${item.wants ?? "?"}; disponível: ${item.available ? "sim" : "não"}`
  ];
  return linhas.filter(Boolean).join("\n");
}

/** Lê o JSON da resposta mesmo que venha com texto ou blocos de código à volta. */
function parseJson(txt: string): any | null {
  const t = String(txt || "").trim();
  try {
    return JSON.parse(t);
  } catch {
    const i = t.indexOf("{");
    const j = t.lastIndexOf("}");
    if (i >= 0 && j > i) {
      try {
        return JSON.parse(t.slice(i, j + 1));
      } catch {
        /* inválido */
      }
    }
    return null;
  }
}

const TIPOS: TipoAduaneiro[] = ["eletronica", "roupa", "calcado", "mala", "brinquedo", "cosmetica", "outro"];
const strList = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim()).slice(0, 4) : []);

let lastAiError = "";
async function geminiAnalyse(item: ProductDetail, itemEur: number | null): Promise<AiAnalysis | null> {
  const key = process.env.GEMINI_API_KEY;
  lastAiError = "";
  const fail = (m: string) => {
    lastAiError = lastAiError ? `${lastAiError}; ${m}` : m;
  };
  if (!key) {
    fail("sem GEMINI_API_KEY");
    return null;
  }
  const models = await availableModels(key);
  // para a análise preferimos o Flash (mais cuidadoso) e caímos para o Lite
  const ordem = [...models.filter((m) => !/lite/.test(m)), ...models.filter((m) => /lite/.test(m))];
  const started = Date.now();
  const prompt = `${PROMPT}\n\nANÚNCIO:\n${anuncioTexto(item, itemEur)}`;
  for (const model of ordem.slice(0, 4)) {
    // raciocínio "low": a resposta não é cortada pelo raciocínio (antes vinha JSON incompleto e a análise desaparecia)
    let tentativas503 = 0;
    for (let k = 0, modos = [true, false]; k < modos.length; k++) {
      const thinking = modos[k];
      const left = 40_000 - (Date.now() - started);
      if (left < 4000) {
        fail("sem tempo");
        return null;
      }
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.2,
              maxOutputTokens: 8192,
              ...(thinking ? { thinkingConfig: { thinkingLevel: "low" } } : {})
            }
          }),
          signal: AbortSignal.timeout(left)
        });
        if (res.status === 400 && thinking) continue; // modelo sem thinkingLevel: repete sem ele
        // 503/500 = modelo sobrecarregado (temporário): espera um pouco e tenta o mesmo modelo outra vez
        if ((res.status === 503 || res.status === 500) && tentativas503 < 2 && 40_000 - (Date.now() - started) > 12_000) {
          tentativas503++;
          fail(`${model}: ${res.status} (a tentar de novo)`);
          await new Promise((r) => setTimeout(r, 1500 * tentativas503));
          k--; // repete o mesmo modo
          continue;
        }
        if (!res.ok) {
          const detail = (await res.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 140);
          console.error("[ia] gemini", model, res.status, detail);
          fail(`${model}: ${res.status}${thinking ? "" : " (sem raciocínio)"} ${detail.match(/"message":\s*"([^"]{0,90})/)?.[1] || ""}`.trim());
          break;
        }
        const j: any = await res.json();
        const txt = (j?.candidates?.[0]?.content?.parts || []).filter((p: any) => !p?.thought).map((p: any) => p?.text || "").join("");
        const o = parseJson(txt);
        if (!o) {
          const why = j?.candidates?.[0]?.finishReason || j?.promptFeedback?.blockReason || "vazio";
          console.error("[ia] JSON inválido", model, why, txt.slice(0, 120));
          fail(`${model}: resposta inválida (${why})`);
          break;
        }
        const risco: Risco = ["baixo", "medio", "alto"].includes(o?.risco) ? o.risco : "medio";
        const peso = Math.round(Number(o?.peso_g));
        const dd = Array.isArray(o?.dim_cm) ? o.dim_cm.map(Number) : [];
        const dimOk = dd.length === 3 && dd.every((n: number) => Number.isFinite(n) && n >= 1 && n <= 200);
        return {
          risco,
          resumo: String(o?.resumo || "").trim().slice(0, 400),
          estado: String(o?.estado || "").trim().slice(0, 200),
          alertas: strList(o?.alertas),
          positivos: strList(o?.positivos),
          pesoG: Number.isFinite(peso) && peso > 50 && peso < 30000 ? peso : 1000,
          dimCm: dimOk ? { c: Math.ceil(dd[0]), l: Math.ceil(dd[1]), a: Math.ceil(dd[2]) } : null,
          tipo: TIPOS.includes(o?.tipo) ? o.tipo : "outro",
          categoriaHipo: typeof o?.categoria_hipobuy === "string" && isHipoCategory(o.categoria_hipobuy.trim()) ? o.categoria_hipobuy.trim() : null
        };
      } catch (e) {
        console.error("[ia] gemini", model, (e as Error).message);
        fail(`${model}: ${(e as Error).name === "TimeoutError" ? "demorou demasiado" : (e as Error).message.slice(0, 60)}`);
        break; // tenta o próximo modelo
      }
    }
  }
  return null;
}

/** Análise + preço final de um anúncio (cache 6 h por anúncio). */
export async function aiForProduct(item: ProductDetail): Promise<AiProductResult> {
  const hit = cache.get(item.id);
  if (hit && Date.now() - hit.at < TTL) return hit;
  const { rate } = await getRate();
  const itemEur = rate && item.priceCny != null ? ceil2(item.priceCny * rate) : null;
  const chinaPostEur = rate && item.postageCny ? ceil2(item.postageCny * rate) : 0;
  const analysis = await geminiAnalyse(item, itemEur);
  let cost: FinalCost | null = null;
  if (itemEur != null) {
    const pesoG = analysis?.pesoG ?? 1000;
    try {
      const dim = analysis?.dimCm ?? null;
      const cat = analysis?.categoriaHipo ?? null;
      const freight = await hipobuyFreight(pesoG, dim, cat ? [cat] : []);
      cost = finalCost(itemEur, chinaPostEur, pesoG, analysis?.tipo ?? "outro", freight, dim, cat);
    } catch (e) {
      console.error("[ia] frete HipoBuy", (e as Error).message);
    }
  }
  const out: AiProductResult = { analysis, cost, at: Date.now(), ...(analysis ? {} : { aiError: lastAiError || "sem resposta" }) };
  // só guarda quando a análise veio completa (senão, um erro passageiro ficava 6 h em cache)
  if (analysis) cache.set(item.id, out);
  if (cache.size > 500) cache.delete(cache.keys().next().value as string);
  return out;
}
