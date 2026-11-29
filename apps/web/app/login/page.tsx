import type { Metadata } from "next";
import { AuthView } from "@/components/AuthView";

export const metadata: Metadata = { title: "Entrar" };

export default function LoginPage() {
  return <AuthView mode="login" />;
}
