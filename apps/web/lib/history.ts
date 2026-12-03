"use client";
/** Histórico de pesquisas: separado POR CONTA (sem sessão não há histórico). */
const OLD_KEY = "community_app_history";
let owner: string | null = null;
const keyOf = () => (owner ? `cr_historico_${owner}` : null);

export function setHistoryOwner(uid: string | null) {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(OLD_KEY);
  } catch {
    /* ignore */
  }
  owner = uid;
  window.dispatchEvent(new CustomEvent("ca:history"));
}

export interface HistoryItem {
  q: string;
  marketplace: string;
  at: number;
}

export function getHistory(): HistoryItem[] {
  const KEY = keyOf();
  if (typeof window === "undefined" || !KEY) return [];
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function pushHistory(q: string, marketplace: string) {
  const KEY = keyOf();
  if (typeof window === "undefined" || !q.trim() || !KEY) return;
  const list = getHistory().filter((h) => !(h.q === q && h.marketplace === marketplace));
  list.unshift({ q: q.trim(), marketplace, at: Date.now() });
  localStorage.setItem(KEY, JSON.stringify(list.slice(0, 50)));
  window.dispatchEvent(new CustomEvent("ca:history"));
}

export function clearHistory() {
  const KEY = keyOf();
  if (KEY) localStorage.removeItem(KEY);
  window.dispatchEvent(new CustomEvent("ca:history"));
}
