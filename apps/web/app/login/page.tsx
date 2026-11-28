import type { Metadata } from "next";
import { Suspense } from "react";
import { GateForm } from "@/components/GateForm";

export const metadata: Metadata = { title: "Entrar" };

export default function LoginPage() {
  return (
    <div className="container-app flex justify-center py-16">
      <div className="card w-full max-w-md p-7">
        <h1 className="text-2xl font-bold text-white">Área privada</h1>
        <p className="mt-1.5 text-sm text-muted">Esta Community Rep é privada. Introduz a palavra-passe da equipa para entrar.</p>
        <Suspense fallback={null}>
          <GateForm />
        </Suspense>
      </div>
    </div>
  );
}
