import type { ReactNode } from "react";

/** Cabeçalho comum às páginas secundárias: título forte, descrição e ações opcionais. */
export function PageHeader({
  title,
  description,
  icon,
  actions
}: {
  title: string;
  description?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="relative mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="flex items-center gap-3 font-display text-3xl font-extrabold tracking-[-0.03em] text-white sm:text-4xl">
          {icon && (
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-brand-400/25 bg-gradient-to-b from-brand-500/25 to-brand-700/10 text-brand-300 shadow-[inset_0_1px_0_rgba(255,255,255,.08)]">
              {icon}
            </span>
          )}
          {title}
        </h1>
        {description && <p className="mt-3 max-w-2xl text-pretty text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </header>
  );
}

/** Estado vazio com direção clara para a próxima ação. */
export function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-14 text-center">
      <p className="font-display text-lg font-semibold text-ink">{title}</p>
      <p className="mt-1.5 max-w-md text-sm text-muted">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
