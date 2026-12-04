"use client";
/* eslint-disable @next/next/no-img-element -- miniaturas do YouTube (i.ytimg.com) */
import { useState } from "react";
import type { YtVideo } from "@/lib/server/youtube";

const vistas = (n: number) => `${n.toLocaleString("pt-PT")} visualizações`;

/**
 * Leitor "leve": mostra só a miniatura; o YouTube (modo de privacidade, youtube-nocookie)
 * só carrega quando a pessoa toca no play.
 */
function Leitor({ v, vertical }: { v: YtVideo; vertical?: boolean }) {
  const [aTocar, setATocar] = useState(false);
  const ratio = vertical ? "aspect-[9/16]" : "aspect-video";
  if (aTocar)
    return (
      <iframe
        className={`${ratio} w-full rounded-xl border-0 bg-black`}
        src={`https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0&modestbranding=1`}
        title={v.title}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
      />
    );
  return (
    <button type="button" onClick={() => setATocar(true)} aria-label={`Ver o vídeo: ${v.title}`} className={`group relative ${ratio} w-full overflow-hidden rounded-xl bg-surface2`}>
      <img
        src={`https://i.ytimg.com/vi/${v.id}/${vertical ? "hq2" : "hqdefault"}.jpg`}
        onError={(e) => ((e.currentTarget as HTMLImageElement).src = `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`)}
        alt=""
        loading="lazy"
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
      />
      <span aria-hidden className="absolute inset-0 grid place-items-center bg-black/10 group-hover:bg-black/0">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-black/70 text-white shadow-lg ring-1 ring-white/30 transition-transform group-hover:scale-110">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
        </span>
      </span>
    </button>
  );
}

export function YouTubeVideos({ videos, canalUrl }: { videos: YtVideo[]; canalUrl: string }) {
  const longos = videos.filter((v) => !v.short).sort((a, b) => b.views - a.views);
  const shorts = videos.filter((v) => v.short).sort((a, b) => b.published.localeCompare(a.published)).slice(0, 10);
  return (
    <div className="space-y-8">
      {longos.length > 0 && (
        <div className="grid gap-5 sm:grid-cols-2">
          {longos.map((v) => (
            <article key={v.id} className="card p-3">
              <Leitor v={v} />
              <h3 className="mt-3 px-1 text-sm font-semibold leading-snug text-ink">{v.title}</h3>
              <p className="mt-1 px-1 pb-1 text-xs text-faint">{vistas(v.views)}</p>
            </article>
          ))}
        </div>
      )}
      {shorts.length > 0 && (
        <div>
          <h3 className="font-display text-base font-bold text-ink">Shorts</h3>
          <div className="-mx-4 mt-3 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
            {shorts.map((v) => (
              <article key={v.id} className="w-40 shrink-0 snap-start sm:w-44">
                <Leitor v={v} vertical />
                <p className="mt-2 line-clamp-2 text-xs font-medium leading-snug text-ink">{v.title}</p>
                <p className="mt-0.5 text-[11px] text-faint">{vistas(v.views)}</p>
              </article>
            ))}
          </div>
        </div>
      )}
      <a href={canalUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
        Ver o canal no YouTube
      </a>
    </div>
  );
}
