"use client";

import { createBrowserClient } from "@supabase/ssr";
import { supabaseAuthEnv } from "./env";

// Supabase Auth w przeglądarce (Client Components). createBrowserClient działa jak
// singleton: jedna instancja na kartę, bez względu na liczbę wywołań.
// Tylko klucz publishable – klucz tajny nigdy nie trafia do przeglądarki.
// Uwaga: tożsamości do autoryzacji NIE bierzemy z przeglądarki – zawsze sprawdza ją serwer.
export function createAuthBrowserClient() {
  const env = supabaseAuthEnv();
  if (!env) throw new Error("Brak NEXT_PUBLIC_SUPABASE_URL lub NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.");
  return createBrowserClient(env.url, env.key);
}
