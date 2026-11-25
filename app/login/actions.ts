"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { authErrorMessage, emailProblem, passwordProblem, type AuthErrorInfo } from "@/lib/auth/messages";
import { safeNextPath } from "@/lib/auth/paths";
import { createAuthServerClient } from "@/lib/auth/server";
import { clearLoginFailures, isLoginBlocked, recordLoginFailure } from "@/lib/rate-limit";

// Logowanie i rejestracja przez Supabase Auth (e-mail + hasło). Sesję zapisuje
// w ciasteczkach klient serwera (@supabase/ssr). Po sukcesie – powrót tam, dokąd
// użytkownik chciał wejść (ukryte pole „next”, tylko adresy wewnątrz aplikacji), inaczej czat.

export type AuthFormState = {
  error: string | null;
  info: string | null;
  email: string;
};

const NOT_CONFIGURED: AuthFormState = {
  error: "Logowanie nie jest skonfigurowane na serwerze (brak ustawień Supabase).",
  info: null,
  email: "",
};

/** Do terminala serwera: kod, status i treść błędu Supabase – bez e-maila i hasła. */
function logAuthError(where: "logowanie" | "rejestracja" | "wylogowanie" | "google", error: AuthErrorInfo) {
  console.error(`[auth] ${where}: ${error.name ?? "błąd"} status=${error.status ?? "?"} code=${error.code ?? "-"} – ${error.message ?? ""}`);
}

function callbackUrl(origin: string, next: string | null, via?: "google"): string {
  const url = new URL("/auth/callback", origin);
  if (next) url.searchParams.set("next", next);
  if (via) url.searchParams.set("via", via);
  return url.toString();
}

/**
 * Adres, pod którym aplikacja właśnie działa (localhost, Vercel…) – bez wpisywania go na sztywno.
 * Przeglądarka wysyła nagłówek Origin przy akcji serwera; zapasowo host z nagłówków.
 * Tylko http/https. Supabase i tak przyjmie powrót wyłącznie na adres z listy Redirect URLs.
 */
async function requestOrigin(): Promise<string | null> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const candidate = h.get("origin") ?? (host ? `${h.get("x-forwarded-proto") ?? "http"}://${host}` : null);
  if (!candidate) return null;
  try {
    const url = new URL(candidate);
    return url.protocol === "http:" || url.protocol === "https:" ? url.origin : null;
  } catch {
    return null;
  }
}

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

async function clientIp(): Promise<string> {
  return (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "local";
}

export async function signIn(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = field(formData, "email").trim().toLowerCase();
  const password = field(formData, "password");
  const problem = emailProblem(email) ?? passwordProblem(password, { signup: false });
  if (problem) return { error: problem, info: null, email };

  const ip = await clientIp();
  if (isLoginBlocked(ip)) {
    return { error: "Za dużo nieudanych prób. Spróbuj ponownie za 15 minut.", info: null, email };
  }

  const supabase = await createAuthServerClient();
  if (!supabase) return { ...NOT_CONFIGURED, email };

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code === "invalid_credentials") recordLoginFailure(ip);
    else logAuthError("logowanie", error);
    return { error: authErrorMessage(error, { signup: false }), info: null, email };
  }
  clearLoginFailures(ip);
  redirect(safeNextPath(field(formData, "next")) ?? "/");
}

export async function signUp(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = field(formData, "email").trim().toLowerCase();
  const password = field(formData, "password");
  const problem = emailProblem(email) ?? passwordProblem(password, { signup: true });
  if (problem) return { error: problem, info: null, email };

  const supabase = await createAuthServerClient();
  if (!supabase) return { ...NOT_CONFIGURED, email };

  // Link z maila potwierdzającego wraca do /auth/callback w tej aplikacji.
  const origin = await requestOrigin();
  if (!origin) return { error: "Nie udało się ustalić adresu aplikacji. Odśwież stronę i spróbuj ponownie.", info: null, email };

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: callbackUrl(origin, safeNextPath(field(formData, "next"))) },
  });
  if (error) {
    logAuthError("rejestracja", error);
    return { error: authErrorMessage(error, { signup: true }), info: null, email };
  }

  // Przy włączonym potwierdzaniu e-maili Supabase nie zgłasza błędu dla istniejącego
  // konta, tylko zwraca „pustego” użytkownika bez tożsamości.
  if (data.user && data.user.identities?.length === 0) {
    return { error: authErrorMessage({ code: "user_already_exists" }, { signup: true }), info: null, email };
  }
  // Potwierdzanie e-maili wyłączone: od razu jest sesja → do czatu.
  if (data.session) redirect(safeNextPath(field(formData, "next")) ?? "/");

  return {
    error: null,
    info: `Konto założone. Wysłaliśmy link potwierdzający na ${email} – kliknij go, a potem się zaloguj.`,
    email,
  };
}

export type GoogleState = { error: string | null };

/**
 * Logowanie przez Google (przepływ PKCE z dokumentacji Supabase dla Next.js, po stronie serwera):
 *   1. tu: signInWithOAuth zapisuje w ciasteczku jednorazowy „code verifier” i zwraca adres
 *      logowania Google (przez Supabase) → przekierowanie,
 *   2. Google → Supabase → /auth/callback?code=… – tam kod wymieniamy na sesję.
 * Client ID i Secret są tylko w panelu Supabase, nie w kodzie.
 */
export async function signInWithGoogle(_prev: GoogleState, formData: FormData): Promise<GoogleState> {
  const supabase = await createAuthServerClient();
  if (!supabase) return { error: NOT_CONFIGURED.error };
  const origin = await requestOrigin();
  if (!origin) return { error: "Nie udało się ustalić adresu aplikacji. Odśwież stronę i spróbuj ponownie." };

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callbackUrl(origin, safeNextPath(field(formData, "next")), "google") },
  });
  if (error || !data.url) {
    if (error) logAuthError("google", error);
    return { error: "Nie udało się rozpocząć logowania przez Google. Spróbuj ponownie za chwilę." };
  }
  redirect(data.url);
}

/**
 * Wylogowanie na tym urządzeniu: Supabase unieważnia sesję i usuwa ciasteczka.
 * Bez redirect() – przycisk „Wyloguj” sam przeładowuje stronę na /login
 * (window.location.replace), co czyści z ekranu rozmowę, historię i profil.
 */
export async function signOut(): Promise<void> {
  const supabase = await createAuthServerClient();
  const { error } = (await supabase?.auth.signOut({ scope: "local" })) ?? { error: null };
  if (error) logAuthError("wylogowanie", error);
}
