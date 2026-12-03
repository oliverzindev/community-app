"use client";
import type { Product } from "@community/shared";

/**
 * Favoritos SEMPRE da conta.
 * - Sem sessão: lista vazia (e o coração pede login).
 * - Com sessão: vêm do servidor (/api/favoritos), iguais em todos os dispositivos.
 * - Enquanto a tabela não existir na base de dados, guarda no dispositivo mas separado POR CONTA;
 *   quando a tabela aparecer, esses favoritos sobem para a conta automaticamente.
 * A lista em memória deixa getFavorites/isFavorite serem instantâneos.
 */
const OLD_KEY = "community_app_favorites"; // antigo: do dispositivo, sem conta → apagado
const localKey = (uid: string) => `cr_favoritos_${uid}`;

let owner: string | null = null;
let cache: Product[] = [];
let modoLocal = false;
let carregado = false;

const emit = () => window.dispatchEvent(new CustomEvent("ca:favorites"));
const chave = (p: { id: string; marketplace: string }) => `${p.marketplace}:${p.id}`;

function lerLocal(uid: string): Product[] {
  try {
    const l = JSON.parse(localStorage.getItem(localKey(uid)) || "[]");
    return Array.isArray(l) ? l : [];
  } catch {
    return [];
  }
}
function gravarLocal() {
  if (!owner) return;
  try {
    localStorage.setItem(localKey(owner), JSON.stringify(cache.slice(0, 500)));
  } catch {
    /* sem espaço: fica só em memória */
  }
}

/** Chamado pela conta sempre que a sessão muda (entrar, sair, trocar de conta). */
export async function loadFavorites(uid: string | null) {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(OLD_KEY);
  } catch {
    /* ignore */
  }
  owner = uid;
  cache = [];
  carregado = false;
  modoLocal = false;
  emit();
  if (!uid) {
    carregado = true;
    return emit();
  }
  try {
    const r = await fetch("/api/favoritos", { cache: "no-store" });
    const j = await r.json().catch(() => ({}));
    if (owner !== uid) return; // entretanto trocou de conta
    if (j?.code === "NO_TABLE") {
      modoLocal = true;
      cache = lerLocal(uid);
    } else if (j?.ok) {
      cache = j.items || [];
      // favoritos que ficaram no dispositivo desta conta (antes da tabela existir) sobem agora
      const pendentes = lerLocal(uid);
      if (pendentes.length) {
        const tem = new Set(cache.map(chave));
        const novos = pendentes.filter((p) => !tem.has(chave(p)));
        const up = novos.length ? await fetch("/api/favoritos", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ items: novos }) }) : null;
        if (!up || up.ok) {
          localStorage.removeItem(localKey(uid));
          cache = [...novos, ...cache].slice(0, 500);
        }
      }
    }
  } catch {
    /* sem rede: lista vazia até voltar */
  } finally {
    if (owner === uid) {
      carregado = true;
      emit();
    }
  }
}

export const favoritesLoaded = () => carregado;

export function getFavorites(): Product[] {
  return owner ? cache : [];
}

export function isFavorite(id: string): boolean {
  return !!owner && cache.some((f) => f.id === id);
}

/** Muda logo no ecrã e grava na conta; se o servidor falhar, volta atrás e avisa. */
export function toggleFavorite(p: Product): boolean {
  if (!owner) return false;
  const k = chave(p);
  const tinha = cache.some((f) => chave(f) === k);
  const antes = cache;
  cache = tinha ? cache.filter((f) => chave(f) !== k) : [p, ...cache].slice(0, 500);
  emit();
  if (modoLocal) {
    gravarLocal();
    return !tinha;
  }
  const uid = owner;
  const pedido = tinha
    ? fetch(`/api/favoritos?id=${encodeURIComponent(p.id)}&m=${encodeURIComponent(p.marketplace)}`, { method: "DELETE" })
    : fetch("/api/favoritos", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ product: p }) });
  pedido
    .then(async (r) => {
      if (r.ok || owner !== uid) return;
      const j = await r.json().catch(() => ({}));
      if (j?.code === "NO_TABLE") {
        modoLocal = true;
        return gravarLocal();
      }
      cache = antes;
      emit();
      window.dispatchEvent(new CustomEvent("ca:favorites-error", { detail: j?.error || "Não foi possível guardar. Tenta de novo." }));
    })
    .catch(() => {
      if (owner !== uid) return;
      cache = antes;
      emit();
      window.dispatchEvent(new CustomEvent("ca:favorites-error", { detail: "Sem ligação. O favorito não foi guardado." }));
    });
  return !tinha;
}

export function removeFavorite(id: string) {
  const p = cache.find((f) => f.id === id);
  if (p) toggleFavorite(p);
}
