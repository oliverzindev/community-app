import type { Metadata } from "next";
import { AuthView } from "@/components/AuthView";

export const metadata: Metadata = { title: "Criar conta" };

export default function RegistoPage() {
  return <AuthView mode="registo" />;
}
