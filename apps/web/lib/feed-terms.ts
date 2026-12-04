/**
 * Termos do feed da página inicial: achados variados, como as recomendações do Xianyu.
 * Ficam em chinês (sem custo de tradução e sempre a mesma pesquisa, por isso a CDN guarda-os)
 * e o servidor SÓ aceita estes termos no /api/feed — senão o feed público servia de pesquisa
 * grátis sem conta. Termos genéricos, sem marcas que a HipoBuy bloqueia.
 */
export const FEED_TERMS: [zh: string, pt: string][] = [
  ["手办", "Figuras"], ["盲盒", "Caixas-surpresa"], ["拼装积木", "Blocos de montar"], ["拍立得", "Câmara instantânea"],
  ["复古相机", "Câmara retro"], ["胶片相机", "Câmara de rolo"], ["机械键盘", "Teclado mecânico"], ["游戏手柄", "Comandos"],
  ["游戏卡带", "Jogos de consola"], ["蓝牙耳机", "Auriculares"], ["头戴耳机", "Headphones"], ["智能手表", "Smartwatch"],
  ["平板电脑", "Tablets"], ["显示器", "Monitores"], ["复古游戏机", "Consolas retro"], ["掌机", "Consola portátil"],
  ["球鞋", "Sapatilhas"], ["篮球鞋", "Ténis de basquete"], ["跑步鞋", "Ténis de corrida"], ["古着", "Roupa vintage"],
  ["卫衣", "Hoodies"], ["冲锋衣", "Corta-vento"], ["羽绒服", "Casaco de penas"], ["牛仔外套", "Blusão de ganga"],
  ["中古包", "Malas vintage"], ["双肩包", "Mochilas"], ["钱包", "Carteiras"], ["棒球帽", "Bonés"],
  ["墨镜", "Óculos de sol"], ["机械手表", "Relógio mecânico"], ["项链", "Colares"], ["戒指", "Anéis"],
  ["香水小样", "Perfumes"], ["黑胶唱片", "Discos de vinil"], ["漫画书", "Manga"], ["动漫周边", "Merch de anime"],
  ["收藏卡牌", "Cartas colecionáveis"], ["合金模型", "Miniaturas"], ["遥控车", "Carros telecomandados"], ["露营装备", "Campismo"],
  ["钓鱼装备", "Pesca"], ["滑板", "Skate"], ["骑行装备", "Ciclismo"], ["健身器材", "Fitness"],
  ["茶具", "Chá"], ["咖啡器具", "Café"], ["香薰蜡烛", "Velas"], ["氛围灯", "Luzes"],
  ["毛绒玩具", "Peluches"], ["宠物用品", "Animais"], ["吉他", "Guitarras"], ["电子琴", "Teclados musicais"],
  ["汉服", "Hanfu"], ["复古台灯", "Candeeiros"], ["键帽", "Keycaps"], ["相机镜头", "Lentes"],
  ["复古收音机", "Rádios retro"], ["陶瓷杯", "Canecas"], ["发饰", "Acessórios de cabelo"], ["围巾", "Cachecóis"]
];

const ZH = new Set(FEED_TERMS.map(([zh]) => zh));
export const isFeedTerm = (q: string) => ZH.has(q.trim());

/** Baralha (Fisher–Yates) para cada visita ver uma mistura diferente. */
export function shuffledFeedTerms(): [string, string][] {
  const a = FEED_TERMS.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Termos do dia: os mesmos para toda a gente durante o dia (Lisboa), por isso ficam em cache e o feed abre logo. */
export function dayFeedTerms(day = lisbonDay(), n = 12): [string, string][] {
  let seed = [...day].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const a = FEED_TERMS.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}

export function lisbonDay(d = new Date()): string {
  return d.toLocaleDateString("en-CA", { timeZone: "Europe/Lisbon" }); // AAAA-MM-DD
}
