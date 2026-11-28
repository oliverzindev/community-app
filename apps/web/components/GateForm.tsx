"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useToast } from "./Toast";

/** Entrada do portão privado: só password partilhada (sem contas). */
export function GateForm() {
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!password) return;
    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password })
      });
      const j = await res.json();
      if (j.ok) {
        const next = params.get("next");
        router.replace(next && next.startsWith("/") ? next : "/");
        router.refresh();
      } else {
        toast(j.error || "Password errada.", "err");
      }
    } catch {
      toast("Não foi possível entrar.", "err");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-3">
      <label className="block">
        <span className="text-xs text-muted">Palavra-passe</span>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="input mt-1"
          placeholder="password da equipa"
          autoFocus
        />
      </label>
      <button className="btn btn-primary btn-block w-full" type="submit" disabled={loading}>
        {loading ? "A entrar…" : "Entrar"}
      </button>
    </form>
  );
}
