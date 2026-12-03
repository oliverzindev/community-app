"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { getHistory, clearHistory, type HistoryItem } from "@/lib/history";
import { IconHistory, IconSearch } from "@/components/icons";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { useAccount } from "@/components/Account";

export default function HistoricoPage() {
  const { ready, user, gate } = useAccount();
  const [items, setItems] = useState<HistoryItem[]>([]);
  useEffect(() => {
    const refresh = () => setItems(getHistory());
    refresh();
    window.addEventListener("ca:history", refresh);
    return () => window.removeEventListener("ca:history", refresh);
  }, []);

  return (
    <div className="container-app py-10">
      <PageHeader
        title="Histórico"
        icon={<IconHistory size={20} />}
        description="As tuas pesquisas recentes nesta conta."
        actions={items.length > 0 ? <button onClick={clearHistory} className="btn btn-ghost text-sm">Limpar histórico</button> : undefined}
      />
      {!ready ? null : !user ? (
        <EmptyState
          title="Entra para ver o teu histórico"
          text="O histórico é da tua conta: sem sessão não guardamos nada."
          action={<button type="button" onClick={() => gate("login")} className="btn btn-primary">Entrar</button>}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="Ainda não há pesquisas"
          text="Quando pesquisares um produto, ele fica aqui para o repetires com um clique."
          action={<Link href="/pesquisa" className="btn btn-primary"><IconSearch size={16} /> Fazer uma pesquisa</Link>}
        />
      ) : (
        <ul className="space-y-2">
          {items.map((h, i) => (
            <li key={i}>
              <Link href={`/pesquisa?q=${encodeURIComponent(h.q)}&m=${h.marketplace}`} className="card group flex items-center justify-between gap-4 p-4 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-brand-500/50">
                <span className="flex min-w-0 items-center gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-surface2 text-brand-300 transition-colors group-hover:bg-brand-600/25"><IconSearch size={15} /></span>
                  <span className="truncate font-medium text-ink">{h.q}</span>
                </span>
                <span className="shrink-0 text-xs text-faint">{new Date(h.at).toLocaleString("pt-PT")}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
