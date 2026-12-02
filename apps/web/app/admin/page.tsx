import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { currentUser } from "@/lib/server/account";
import { AdminDashboard } from "@/components/AdminDashboard";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Painel", robots: { index: false, follow: false } };

/** Painel só para administradores. Para quem não é, a página simplesmente não existe (404). */
export default async function AdminPage() {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) notFound();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) notFound();
  return <AdminDashboard email={user.email || ""} />;
}
