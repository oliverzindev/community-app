"use client";
import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_URL, SUPABASE_ANON_KEY, supabaseReady } from "./config";

/** Cliente Supabase no browser. Devolve null se ainda não estiver configurado. */
export function createClient() {
  if (!supabaseReady) return null;
  return createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}
