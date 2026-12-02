/*
 * Categorias de produto da HipoBuy (calculadora de frete), com as mesmas restrições:
 * cada linha de envio aceita ou recusa certas categorias (ex.: telemóvel, bateria, líquido).
 * Códigos copiados da calculadora deles (hipobuy.com/estimation); rótulos em português.
 */
export interface HipoCategory { code: string; label: string; children: [code: string, label: string][] }

export const HIPO_CATEGORIES: HipoCategory[] = [
 {
  "code": "CLOTHING_ACCESSORIES",
  "label": "Roupa",
  "children": [
   [
    "CLOTHING_ACCESSORIES_COMMON_GOODS",
    "sem marca"
   ],
   [
    "CLOTHING_ACCESSORIES_COMMON_BRAND",
    "marca comum"
   ],
   [
    "CLOTHING_ACCESSORIES_INTERNATIONAL_BRAND",
    "marca internacional"
   ],
   [
    "CLOTHING_ACCESSORIES_BUILT-IN_BATTERY_MAGNETISM",
    "com bateria/íman"
   ],
   [
    "CLOTHING_ACCESSORIES_LUXURY_BRAND",
    "marca de luxo"
   ]
  ]
 },
 {
  "code": "DAILY_NECESSITIES",
  "label": "Necessidades diárias",
  "children": [
   [
    "DAILY_NECESSITIES_COMMON_GOODS",
    "sem marca"
   ],
   [
    "DAILY_NECESSITIES_COMMON_BRAND",
    "marca comum"
   ],
   [
    "DAILY_NECESSITIES_INTERNATIONAL_BRAND",
    "marca internacional"
   ],
   [
    "DAILY_NECESSITIES_LUXURY_BRAND",
    "marca de luxo"
   ],
   [
    "DAILY_NECESSITIES_BUILT-IN_BATTERY_MAGNETISM",
    "com bateria/íman"
   ],
   [
    "DAILY_NECESSITIES_SUPPORTING_BATTERY",
    "com bateria à parte"
   ],
   [
    "DAILY_NECESSITIES_LIQUID",
    "líquido"
   ],
   [
    "DAILY_NECESSITIES_PASTE",
    "pasta"
   ],
   [
    "DAILY_NECESSITIES_POWDER",
    "pó"
   ],
   [
    "DAILY_NECESSITIES_SENSITIVE_PRODUCTS",
    "produto sensível"
   ]
  ]
 },
 {
  "code": "BELT",
  "label": "Cintos",
  "children": [
   [
    "BELT_COMMON_GOODS",
    "sem marca"
   ],
   [
    "BELT_INTERNATIONAL_BRAND",
    "marca internacional"
   ],
   [
    "BELT_COMMON_BRAND",
    "marca comum"
   ],
   [
    "BELT_LUXURY_BRAND",
    "marca de luxo"
   ]
  ]
 },
 {
  "code": "LUGGAGE",
  "label": "Malas e mochilas",
  "children": [
   [
    "LUGGAGE_COMMON_GOODS",
    "sem marca"
   ],
   [
    "LUGGAGE_INTERNATIONAL_BRAND",
    "marca internacional"
   ],
   [
    "LUGGAGE_COMMON_BRAND",
    "marca comum"
   ],
   [
    "LUGGAGE_BUILT-IN_BATTERY_MAGNETISM",
    "com bateria/íman"
   ],
   [
    "LUGGAGE_LUXURY_BRAND",
    "marca de luxo"
   ]
  ]
 },
 {
  "code": "SHOES",
  "label": "Calçado",
  "children": [
   [
    "SHOES_COMMON_GOODS",
    "sem marca"
   ],
   [
    "SHOES_INTERNATIONAL_BRAND",
    "marca internacional"
   ],
   [
    "SHOES_BUILT-IN_BATTERY_MAGNETISM",
    "com bateria/íman"
   ],
   [
    "SHOES_COMMON_BRAND",
    "marca comum"
   ],
   [
    "SHOES_LIQUID",
    "líquido"
   ],
   [
    "SHOES_LUXURY_BRAND",
    "marca de luxo"
   ]
  ]
 },
 {
  "code": "ORNAMENTS",
  "label": "Bijuteria e joias",
  "children": [
   [
    "ORNAMENTS_COMMON_GOODS",
    "sem marca"
   ],
   [
    "ORNAMENTS_COMMON_BRAND",
    "marca comum"
   ],
   [
    "ORNAMENTS_GOLD_JEWELRY",
    "joias de ouro"
   ],
   [
    "ORNAMENTS_INTERNATIONAL_BRAND",
    "marca internacional"
   ],
   [
    "ORNAMENTS_LUXURY_BRAND",
    "marca de luxo"
   ],
   [
    "ORNAMENTS_BUILT-IN_BATTERY_MAGNETISM",
    "com bateria/íman"
   ]
  ]
 },
 {
  "code": "GLASSES",
  "label": "Óculos",
  "children": [
   [
    "GLASSES_COMMON_GOODS",
    "sem marca"
   ],
   [
    "GLASSES_INTERNATIONAL_BRAND",
    "marca internacional"
   ],
   [
    "GLASSES_COMMON_BRAND",
    "marca comum"
   ],
   [
    "GLASSES_LUXURY_BRAND",
    "marca de luxo"
   ]
  ]
 },
 {
  "code": "COSMETICS",
  "label": "Cosmética",
  "children": [
   [
    "COSMETICS_INTERNATIONAL_BRAND",
    "marca internacional"
   ],
   [
    "COSMETICS_LIQUID_BELOW_10ML",
    "líquido até 10 ml"
   ],
   [
    "COSMETICS_LIQUID_ABOVE_10ML",
    "líquido acima de 10 ml"
   ],
   [
    "COSMETICS_PERFUME___AROMATHERAPY___NAIL_POLISH_(BELOW100ML)",
    "perfume/aromaterapia/verniz até 100 ml"
   ],
   [
    "COSMETICS_COMMON_BRAND",
    "marca comum"
   ],
   [
    "COSMETICS_PASTE",
    "pasta/creme"
   ],
   [
    "COSMETICS_POWDER",
    "pó"
   ],
   [
    "COSMETICS_FLUIDS_ABOVE_150ML",
    "fluido acima de 150 ml"
   ],
   [
    "COSMETICS_FLUIDS_BELOW_150ML",
    "fluido até 150 ml"
   ],
   [
    "COSMETICS_LUXURY_BRAND",
    "marca de luxo"
   ]
  ]
 },
 {
  "code": "BATTERY",
  "label": "Baterias",
  "children": [
   [
    "BATTERY_BATTERY",
    "bateria"
   ],
   [
    "BATTERY_RECHARGE_BATTERY",
    "bateria recarregável/powerbank"
   ]
  ]
 },
 {
  "code": "MEDICINES",
  "label": "Medicamentos",
  "children": [
   [
    "MEDICINES_LIQUID",
    "líquido"
   ],
   [
    "TABLET",
    "comprimidos"
   ],
   [
    "MEDICINES_PASTE",
    "pomada"
   ],
   [
    "HEALTH SUPPLEMENTS",
    "suplementos"
   ],
   [
    "MEDICINES_POWDER",
    "pó"
   ],
   [
    "MEDICINES_INFLAMMABLE_SUBSTANCE",
    "inflamável"
   ]
  ]
 },
 {
  "code": "FRAGILE_ITEMS",
  "label": "Frágeis",
  "children": [
   [
    "FRAGILE_ITEMS_COMMON_GOODS",
    "frágil comum"
   ],
   [
    "FRAGILE_ITEMS_GLASSWARE",
    "vidro"
   ],
   [
    "FRAGILE_ITEMS_CERAMICS",
    "cerâmica"
   ]
  ]
 },
 {
  "code": "FOOD",
  "label": "Comida",
  "children": [
   [
    "FOOD_NON-MEAT_FOOD",
    "sem carne"
   ],
   [
    "FOOD_MEAT_PRODUCTS",
    "com carne"
   ],
   [
    "FOOD_LIQUID",
    "líquido"
   ],
   [
    "FOOD_TEAS",
    "chá"
   ],
   [
    "FOOD_PASTE",
    "pasta"
   ],
   [
    "FOOD_POWDER",
    "pó"
   ],
   [
    "FOOD_DRY FOOD",
    "comida seca"
   ]
  ]
 },
 {
  "code": "BOOKS_CD",
  "label": "Livros e CDs",
  "children": [
   [
    "BOOKS_CD_COMMON_GOODS",
    "livros/CDs"
   ]
  ]
 },
 {
  "code": "HIGH_VALUE_PRODUCTS",
  "label": "Alto valor",
  "children": [
   [
    "HIGH_VALUE_PRODUCTS_PHONE",
    "telemóvel de alto valor"
   ],
   [
    "HIGH_VALUE_PRODUCTS_LAPTOP",
    "portátil"
   ],
   [
    "HIGH_VALUE_PRODUCTS_ELECTRONIC_PRODUCT",
    "eletrónico de alto valor"
   ],
   [
    "HIGH_VALUE_PRODUCTS_GOLD_RONAMENTS",
    "ouro"
   ],
   [
    "HIGH_VALUE_PRODUCTS_WRISTWATCH",
    "relógio de alto valor"
   ]
  ]
 },
 {
  "code": "ADULT_PRODUCTS",
  "label": "Adultos",
  "children": [
   [
    "ADULT_PRODUCTS_BUILT-IN_BATTERY_MAGNETISM",
    "com bateria/íman"
   ],
   [
    "ADULT_PRODUCTS_SUPPORTING_BATTERY",
    "com bateria à parte"
   ],
   [
    "ADULT_PRODUCTS_LIQUID",
    "líquido"
   ],
   [
    "ADULT_PRODUCTS_POWDER",
    "pó"
   ],
   [
    "ADULT_PRODUCTS_Paste",
    "pasta"
   ],
   [
    "ADULT_PRODUCTS_COMMON_GOODS",
    "comum"
   ],
   [
    "ADULT_PRODUCTS_INFLATABLE_doll",
    "insuflável"
   ]
  ]
 },
 {
  "code": "DANGEROUS_GOODS",
  "label": "Mercadorias perigosas",
  "children": [
   [
    "DANGEROUS_GOODS_EXPLOSIVES",
    "explosivos"
   ],
   [
    "DANGEROUS_GOODS_COMPERESSED_GAS",
    "gás comprimido"
   ],
   [
    "DANGEROUS_GOODS_FLORA_AND_FAUNA",
    "plantas/animais"
   ],
   [
    "DANGEROUS_GOODS_TOXIC_CHEMICAL",
    "químico tóxico"
   ],
   [
    "DANGEROUS_GOODS_OTHERS",
    "outros"
   ],
   [
    "DANGEROUS_GOODS_Electronic Cigarette",
    "cigarro eletrónico"
   ]
  ]
 },
 {
  "code": "TOYS___GAMES",
  "label": "Brinquedos e jogos",
  "children": [
   [
    "TOYS___GAMES_COMMON_GOODS",
    "sem marca"
   ],
   [
    "TOYS___GAMES_GARAGE_KIT_WITH_HEIGHT_BELOW_30CM",
    "figura até 30 cm"
   ],
   [
    "TOYS___GAMES_GARAGE_KIT_WITH_HEIGHT_ABOVE_30CM",
    "figura acima de 30 cm"
   ],
   [
    "TOYS___GAMES_INTERNATIONAL_BRAND",
    "marca internacional"
   ],
   [
    "TOYS___GAMES_LUXURY_BRAND",
    "marca de luxo"
   ],
   [
    "TOYS___GAMES_BUILT-IN_BATTERY_MAGNETISM",
    "com bateria/íman"
   ],
   [
    "TOYS_COMMON_BRAND",
    "marca comum"
   ],
   [
    "TOYS___GAMES_SUPPORTING_BATTERY",
    "com bateria à parte"
   ],
   [
    "TOYS___GAMES_LIQUID",
    "líquido"
   ],
   [
    "TOYS___GAMES_PASTE",
    "pasta"
   ],
   [
    "TOYS___GAMES_POWDER",
    "pó"
   ]
  ]
 },
 {
  "code": "WATCHES",
  "label": "Relógios",
  "children": [
   [
    "WATCHES_COMMON_GOODS",
    "sem marca"
   ],
   [
    "WATCHES_INTERNATIONAL_BRAND",
    "marca internacional"
   ],
   [
    "WATCHES_COMMON_BRAND",
    "marca comum"
   ],
   [
    "WATCHES_BUILT-IN_BATTERY_MAGNETISM",
    "com bateria (smartwatch)"
   ],
   [
    "WATCHES_SUPPORTING_BATTERY",
    "com bateria à parte"
   ],
   [
    "WATCHES_LUXURY_BRAND",
    "marca de luxo"
   ]
  ]
 },
 {
  "code": "ELECTRONICS",
  "label": "Eletrónicos",
  "children": [
   [
    "ELECTRONICS_COMMON_GOODS",
    "sem marca"
   ],
   [
    "ELECTRONICS_COMMON_BRAND",
    "marca comum"
   ],
   [
    "ELECTRONICS_INTERNATIONAL_BRAND",
    "marca internacional"
   ],
   [
    "ELECTRONICS_LUXURY_BRAND",
    "marca de luxo"
   ],
   [
    "ELECTRONICS_BUILT-IN_BATTERY_MAGNETISM",
    "com bateria interna/íman"
   ],
   [
    "ELECTRONICS_SUPPORTING_BATTERY",
    "com bateria à parte"
   ],
   [
    "ELECTRONICS_CELL_PHONE",
    "telemóvel"
   ],
   [
    "ELECTRONICS_Wireless Bluetooth hea",
    "auriculares Bluetooth"
   ],
   [
    "ELECTRONICS_Unmanned Aerial Vehicle (UAV)",
    "drone"
   ]
  ]
 }
];

const BY_CODE = new Map<string, { parent: string; label: string }>();
for (const g of HIPO_CATEGORIES) for (const [code, label] of g.children) BY_CODE.set(code, { parent: g.label, label });

export const isHipoCategory = (code: string) => BY_CODE.has(code);

/** "Eletrónicos › telemóvel" */
export function hipoCategoryLabel(code: string): string {
  const c = BY_CODE.get(code);
  return c ? `${c.parent} › ${c.label}` : code;
}
