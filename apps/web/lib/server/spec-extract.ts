import type { ProductSpec } from "@community/shared";

/**
 * Quando o vendedor não preenche as especificações no Xianyu, tira-as do título e da
 * descrição (em chinês) com regras simples. Sem custo de API e instantâneo.
 * Cada spec sai já em português e marcada com auto: true.
 */

const BRANDS: [RegExp, string][] = [
  [/苹果|apple|macbook|iphone|ipad|airpods|imac/i, "Apple"],
  [/华为|huawei/i, "Huawei"], [/荣耀|honor/i, "Honor"], [/小米|红米|xiaomi|redmi/i, "Xiaomi"],
  [/三星|samsung|galaxy/i, "Samsung"], [/索尼|sony|playstation|ps[345]\b/i, "Sony"],
  [/任天堂|nintendo|switch/i, "Nintendo"], [/微软|microsoft|xbox|surface/i, "Microsoft"],
  [/联想|lenovo|thinkpad|拯救者/i, "Lenovo"], [/戴尔|dell|alienware|外星人/i, "Dell"], [/惠普|\bhp\b/i, "HP"],
  [/华硕|asus|rog\b/i, "ASUS"], [/宏碁|acer/i, "Acer"], [/微星|\bmsi\b/i, "MSI"],
  [/佳能|canon/i, "Canon"], [/尼康|nikon/i, "Nikon"], [/富士|fujifilm/i, "Fujifilm"], [/大疆|\bdji\b/i, "DJI"],
  [/罗技|logitech/i, "Logitech"], [/雷蛇|razer/i, "Razer"], [/\boppo\b/i, "OPPO"], [/\bvivo\b/i, "vivo"],
  [/一加|oneplus/i, "OnePlus"], [/戴森|dyson/i, "Dyson"], [/乐高|lego/i, "LEGO"], [/万代|bandai/i, "Bandai"],
  [/耐克|nike/i, "Nike"], [/阿迪达斯|adidas/i, "Adidas"], [/新百伦|new balance/i, "New Balance"]
];

const MODEL =
  /(MacBook\s?(?:Pro|Air)?|iPhone\s?\d{1,2}\s?(?:Pro\s?Max|Pro|Plus|mini)?|iPad\s?(?:Pro|Air|mini)?|AirPods\s?(?:Pro|Max)?\s?\d?|Switch\s?(?:OLED|Lite)?|PS[345]\s?(?:Pro|Slim)?|Xbox\s?(?:Series\s?[XS]|One)?|Galaxy\s?[A-Z]\d{1,2}\s?(?:Ultra|\+)?|ThinkPad\s?[A-Z]\d{1,3}|Surface\s?(?:Pro|Laptop)?\s?\d{0,2})/i;

const COLORS: [string, string][] = [
  ["深空灰", "Cinzento sideral"], ["深空黑", "Preto sideral"], ["午夜色", "Meia-noite"], ["星光色", "Luz das estrelas"],
  ["黑色", "Preto"], ["白色", "Branco"], ["银色", "Prateado"], ["金色", "Dourado"], ["灰色", "Cinzento"],
  ["蓝色", "Azul"], ["红色", "Vermelho"], ["粉色", "Rosa"], ["绿色", "Verde"], ["紫色", "Roxo"], ["黄色", "Amarelo"]
];

const STORAGE_GB = new Set([16, 32, 64, 128, 256, 512, 1024, 2048]);
const gb = (n: number, unit: string) => (/t/i.test(unit) ? `${n} TB` : `${n} GB`);

export function extractSpecs(title: string, desc: string): ProductSpec[] {
  const t = `${title}\n${desc}`.replace(/\s+/g, " ");
  const out: ProductSpec[] = [];
  const add = (labelPt: string, valuePt: string) => {
    if (!out.some((s) => s.label === labelPt)) out.push({ label: labelPt, value: valuePt, labelPt, valuePt, auto: true });
  };

  const brand = BRANDS.find(([re]) => re.test(t));
  if (brand) add("Marca", brand[1]);

  const model = t.match(MODEL);
  if (model) add("Modelo", model[1].replace(/\s+/g, " ").trim());

  const year = t.match(/(20[12]\d)\s*(?:年款|款|年)/) || t.match(/(?:MacBook|iPhone|iPad|ThinkPad|Surface)[^。，,]{0,24}?\b(20[12]\d)\b/i);
  if (year) add("Ano", year[1]);

  const chip = t.match(/\b(M[1-4](?:\s?(?:Pro|Max|Ultra))?)(?=\s|芯|$|[^\w])/) || t.match(/\b(A1\d)(?:\s?(?:Pro|Bionic))?(?=芯|\s)/);
  const intel = t.match(/\b(i[3579])[-\s]?(\d{4,5}[A-Z]{0,2})?\b/i);
  const ryzen = t.match(/(?:锐龙|ryzen)\s?([3579])\s?(\d{4}[A-Z]{0,2})?/i);
  if (chip) add("Processador", `Apple ${chip[1]}`);
  else if (intel) add("Processador", `Intel Core ${intel[1].toLowerCase()}${intel[2] ? `-${intel[2].toUpperCase()}` : ""}`);
  else if (ryzen) add("Processador", `AMD Ryzen ${ryzen[1]}${ryzen[2] ? ` ${ryzen[2].toUpperCase()}` : ""}`);

  const screen = t.match(/(\d{1,2}(?:\.\d)?)\s*(?:英寸|寸|吋|inch)/i);
  if (screen && +screen[1] >= 5 && +screen[1] <= 34) add("Ecrã", `${screen[1].replace(".", ",")} polegadas`);

  // "16+256G", "16G+512G", "8GB+256GB"
  const combo = t.match(/\b(\d{1,2})\s*(?:G|GB)?\s*\+\s*(\d{2,4}|[1-8])\s*(G|GB|T|TB)\b/i);
  if (combo) {
    add("Memória RAM", `${combo[1]} GB`);
    add("Armazenamento", gb(+combo[2], combo[3]));
  } else {
    const ram = t.match(/(\d{1,2})\s*(?:G|GB)\s*(?:内存|运存|RAM)/i) || t.match(/(?:内存|运存)\s*[:：]?\s*(\d{1,2})\s*(?:G|GB)/i);
    if (ram) add("Memória RAM", `${ram[1]} GB`);
    const st = [...t.matchAll(/\b(\d{1,4})\s*(G|GB|T|TB)\b/gi)].find(
      (m) => (/t/i.test(m[2]) ? +m[1] >= 1 && +m[1] <= 8 : STORAGE_GB.has(+m[1])) && (!ram || m[1] !== ram[1])
    );
    if (st) add("Armazenamento", gb(+st[1], st[2]));
  }

  const battery = t.match(/电池(?:健康度?|效率|容量|寿命)?\s*[:：]?\s*(\d{2,3})\s*%/);
  if (battery && +battery[1] <= 100) add("Saúde da bateria", `${battery[1]}%`);
  const cycles = t.match(/循环\s*(?:次数)?\s*[:：]?\s*(\d{1,4})\s*次?/);
  if (cycles) add("Ciclos da bateria", cycles[1]);

  const color = COLORS.find(([zh]) => t.includes(zh));
  if (color) add("Cor", color[1]);

  const shoe = t.match(/\b(3[4-9]|4[0-8])(?:\.5)?\s*码/);
  const cloth = t.match(/\b(XXXL|XXL|XL|[2-5]XL|XS|S|M|L)\s*码/i);
  if (shoe) add("Tamanho", `${shoe[0].replace(/\s*码/, "").replace(".", ",")} (EU)`);
  else if (cloth) add("Tamanho", cloth[1].toUpperCase());

  if (/全新未拆|全新未使用|未拆封/.test(t)) add("Estado", "Novo, selado");
  else if (/全新/.test(t)) add("Estado", "Novo");
  else {
    const cond = t.match(/(\d{2})\s*新/);
    if (cond && +cond[1] >= 50 && +cond[1] <= 99) add("Estado", `Usado, ${cond[1]}% novo`);
  }

  if (/配件齐全|全套|全配/.test(t)) add("Incluído", "Completo, com acessórios");
  else if (/原装?盒|带盒|有盒/.test(t)) add("Incluído", "Com caixa original");
  else if (/裸机|无盒|没有盒/.test(t)) add("Incluído", "Só o aparelho, sem caixa");

  if (/在保|保修期内|还有保修/.test(t)) add("Garantia", "Ainda na garantia");

  return out;
}
