import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { accountDisplay } from "./account";
import { supabaseAuthEnv } from "./env";

// Supabase Auth po stronie serwera (Server Components, Server Actions, Route Handlers).
// Tożsamość ustala WYŁĄCZNIE serwer: supabase.auth.getClaims() weryfikuje podpis tokenu
// z ciasteczka (i w razie potrzeby najpierw odświeża sesję). Nigdy getSession() – to tylko
// odczyt ciasteczka bez weryfikacji. Nigdy identyfikator z formularza, adresu ani od modelu.

/** name / avatarUrl – tylko do wyświetlenia (z danych konta, np. Google), nie do uprawnień. */
export type AuthUser = { id: string; email: string | null; name: string | null; avatarUrl: string | null };

/** Nowy klient na każde żądanie (tak każe dokumentacja @supabase/ssr). null = brak ustawień. */
export async function createAuthServerClient() {
  const env = supabaseAuthEnv();
  if (!env) return null;
  const cookieStore = await cookies();
  return createServerClient(env.url, env.key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Server Component nie może ustawiać ciasteczek – sesję odświeża proxy.ts
          // (razem z nagłówkami „nie zapisuj w pamięci podręcznej”).
        }
      },
    },
  });
}

/**
 * Zweryfikowany użytkownik albo null (brak sesji, nieważny token, sesja zakończona, brak ustawień).
 *   1. getClaims() – sprawdza podpis tokenu (i w razie potrzeby odświeża sesję),
 *   2. getUser()   – pyta serwer Supabase, czy sesja nadal istnieje. Bez tego token
 *                    skopiowany przed wylogowaniem działałby do końca swojej ważności (~1 h),
 *                    bo sam podpis po wylogowaniu się nie zmienia.
 */
export async function getCurrentUser(): Promise<AuthUser | null> {
  const supabase = await createAuthServerClient();
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getClaims();
  const sub = data?.claims?.sub;
  if (error || typeof sub !== "string" || !sub) return null;
  const { data: fresh, error: userError } = await supabase.auth.getUser();
  if (userError || !fresh.user || fresh.user.id !== sub) return null;
  return { id: fresh.user.id, email: fresh.user.email ?? null, ...accountDisplay(fresh.user.user_metadata) };
}

/** Strony: zalogowany użytkownik albo przekierowanie na /login. */
export async function requirePageUser(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/**
 * Endpointy w app/api: wywołaj NA POCZĄTKU, zanim przeczytasz treść żądania,
 * dotkniesz bazy albo modelu. Zwraca użytkownika albo gotową odpowiedź 401 / 503.
 */
export async function apiUser(): Promise<AuthUser | Response> {
  if (!supabaseAuthEnv()) {
    return Response.json(
      { error: "Logowanie nie jest skonfigurowane na serwerze (brak ustawień Supabase)." },
      { status: 503 },
    );
  }
  const user = await getCurrentUser();
  if (!user) {
    return Response.json(
      { error: "Brak ważnej sesji. Zaloguj się ponownie." },
      { status: 401 },
    );
  }
  return user;
}
