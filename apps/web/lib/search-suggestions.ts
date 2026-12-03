/**
 * Sugestões da barra de pesquisa (só no browser, sem custo de API).
 * Termos genéricos em português, sem marcas que a HipoBuy bloqueia.
 */
import { FEED_TERMS } from "./feed-terms";

const EXTRA = [
  "Portátil", "Telemóvel", "Tablet", "Consola", "Comando PS5", "Nintendo Switch", "Jogos de Switch", "Câmara fotográfica",
  "Lente de câmara", "Drone", "Coluna bluetooth", "Auriculares sem fios", "Teclado", "Rato gaming", "Monitor gaming",
  "Placa gráfica", "Carregador", "Powerbank", "Smartwatch", "Relógio", "Relógio vintage", "Casaco", "Casaco de inverno",
  "Blusão de couro", "Calças de ganga", "Camisola", "T-shirt", "Camisa", "Calções", "Fato de treino", "Sapatilhas brancas",
  "Botas", "Chinelos", "Sapatos de couro", "Mala de mão", "Mala de viagem", "Pochete", "Cinto", "Óculos", "Pulseira",
  "Brincos", "Chapéu", "Gorro", "Luvas", "Meias", "Perfume", "Maquilhagem", "Secador de cabelo", "Máquina de café",
  "Figuras de anime", "Lego", "Cartas Pokémon", "Peluche", "Brinquedos", "Bicicleta", "Trotinete", "Equipamento de futebol",
  "Camisola de futebol", "Raquete", "Tenda de campismo", "Cana de pesca", "Guitarra elétrica", "Baixo", "Bateria eletrónica",
  "Microfone", "Mesa de mistura", "Livros", "Manga em chinês", "Decoração", "Candeeiro", "Tapete", "Cadeira gaming",
  "Secretária", "Acessórios de carro", "Ferramentas", "Material de escritório", "Capa de telemóvel", "Película de ecrã"
];

export const SUGGESTIONS: string[] = [...new Set([...FEED_TERMS.map(([, pt]) => pt), ...EXTRA])];

/** Mostradas com a barra vazia. */
export const POPULAR = ["Sapatilhas", "Hoodies", "Auriculares", "Figuras", "Teclado mecânico", "Malas vintage", "Consolas retro", "Óculos de sol"];

/** sem acentos e em minúsculas, para "tenis" encontrar "Ténis" */
export const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Até `max` sugestões para o texto: recentes primeiro, depois o que começa pelo texto, depois o que o contém. */
export function suggest(q: string, recent: string[], max = 6): string[] {
  const n = norm(q);
  if (!n) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  const add = (s: string) => {
    const k = norm(s);
    if (!k || k === n || seen.has(k)) return;
    seen.add(k);
    out.push(s);
  };
  recent.filter((r) => norm(r).includes(n)).forEach(add);
  const words = (s: string) => norm(s).split(/\s+/);
  SUGGESTIONS.filter((s) => norm(s).startsWith(n)).forEach(add);
  SUGGESTIONS.filter((s) => words(s).some((w) => w.startsWith(n))).forEach(add);
  if (n.length >= 3) SUGGESTIONS.filter((s) => norm(s).includes(n)).forEach(add);
  return out.slice(0, max);
}
