"use client";
/* eslint-disable @next/next/no-img-element -- miniaturas do YouTube */
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useAccount } from "./Account";
import { useToast } from "./Toast";

type V = { id: string; title: string; published: string; short: boolean };

const chave = (uid: string | null) => `cr_notif_visto_${uid || "anon"}`;
const avisados = "cr_notif_avisados";
const quando = (iso: string) => {
  const d = (Date.now() - new Date(iso).getTime()) / 86400000;
  if (d < 1) return "hoje";
  if (d < 2) return "ontem";
  if (d < 7) return `há ${Math.floor(d)} dias`;
  return new Date(iso).toLocaleDateString("pt-PT", { day: "numeric", month: "short" });
};
const linkDe = (v: V) => (v.short ? `https://www.youtube.com/shorts/${v.id}` : `https://www.youtube.com/watch?v=${v.id}`);

/**
 * Sino de notificações: avisa quando sai um vídeo ou Short novo no canal.
 * Guarda no navegador (por conta) até quando já viste; um vídeo novo também aparece num aviso, uma vez.
 */
export function Notifications() {
  const { ready, user } = useAccount();
  const toast = useToast();
  const [videos, setVideos] = useState<V[]>([]);
  const [visto, setVisto] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const uid = user?.id ?? null;

  useEffect(() => {
    if (!ready) return;
    let fim = false;
    fetch("/api/videos")
      .then((r) => r.json())
      .then((j: { videos?: V[] }) => {
        if (fim || !j.videos?.length) return;
        const vs = j.videos;
        let v: string | null = null;
        try {
          v = localStorage.getItem(chave(uid));
          // primeira visita: só conta como novo o que saiu nos últimos 7 dias
          if (!v) {
            v = new Date(Date.now() - 7 * 86400000).toISOString();
            localStorage.setItem(chave(uid), v);
          }
        } catch {
          v = new Date(Date.now() - 7 * 86400000).toISOString();
        }
        setVideos(vs);
        setVisto(v);
        // um aviso no ecrã para o vídeo novo mais recente (só uma vez por vídeo)
        const novo = vs.find((x) => x.published > (v as string));
        if (novo) {
          try {
            const ja: string[] = JSON.parse(localStorage.getItem(avisados) || "[]");
            if (!ja.includes(novo.id)) {
              toast(`${novo.short ? "Short novo" : "Vídeo novo"} no canal: ${novo.title}`);
              localStorage.setItem(avisados, JSON.stringify([novo.id, ...ja].slice(0, 30)));
            }
          } catch {
            /* sem armazenamento: sem aviso */
          }
        }
      })
      .catch(() => {});
    return () => {
      fim = true;
    };
  }, [ready, uid, toast]);

  useEffect(() => {
    const fora = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", esc);
    };
  }, []);

  const novos = visto ? videos.filter((v) => v.published > visto) : [];

  function abrir() {
    setOpen((o) => !o);
    if (novos.length) {
      // ao abrir, fica tudo marcado como visto (os pontos azuis só somem na próxima vez)
      const agora = videos[0]?.published || new Date().toISOString();
      try {
        localStorage.setItem(chave(uid), agora);
      } catch {
        /* ignore */
      }
      setTimeout(() => setVisto(agora), 4000);
    }
  }

  if (!videos.length) return null;
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={abrir}
        aria-label={novos.length ? `Notificações: ${novos.length} ${novos.length === 1 ? "nova" : "novas"}` : "Notificações"}
        aria-expanded={open}
        className="relative grid h-9 w-9 place-items-center rounded-full border sm:h-10 sm:w-10 border-line bg-surface2/60 text-muted transition-colors hover:text-white"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {novos.length > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-navy">
            {novos.length > 9 ? "9+" : novos.length}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            role="dialog"
            aria-label="Notificações"
            className="fixed inset-x-3 top-16 z-50 overflow-hidden rounded-2xl border border-line bg-surface shadow-lift sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96"
          >
            <p className="border-b border-line px-4 py-3 text-sm font-semibold text-ink">Novidades do canal</p>
            <ul className="max-h-[60vh] overflow-y-auto">
              {videos.slice(0, 8).map((v) => {
                const novo = !!visto && v.published > visto;
                return (
                  <li key={v.id}>
                    <a href={linkDe(v)} target="_blank" rel="noopener noreferrer" className="flex gap-3 px-4 py-3 hover:bg-surface2/70">
                      <img
                        src={`https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`}
                        alt=""
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          const img = e.currentTarget as HTMLImageElement;
                          if (!img.src.endsWith("/hqdefault.jpg")) img.src = `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`;
                        }}
                        className="h-12 w-20 shrink-0 rounded-md bg-surface2 object-cover"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-sm leading-snug text-ink">{v.title}</span>
                        <span className="mt-0.5 block text-[11px] text-faint">
                          {v.short ? "Short" : "Vídeo"} · {quando(v.published)}
                        </span>
                      </span>
                      {novo && <span aria-label="Novo" className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-400" />}
                    </a>
                  </li>
                );
              })}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
