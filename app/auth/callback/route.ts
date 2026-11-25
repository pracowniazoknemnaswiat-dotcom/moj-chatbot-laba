import { NextResponse } from "next/server";
import { accountDisplay } from "@/lib/auth/account";
import { safeNextPath } from "@/lib/auth/paths";
import { greetingName } from "@/lib/greeting";
import { fillProfileNameIfEmpty } from "@/lib/profile";
import { createAuthServerClient } from "@/lib/auth/server";

// Powrót z logowania przez Google i z linku potwierdzającego e-mail (Supabase, przepływ PKCE: ?code=…).
// Wymienia jednorazowy kod na sesję w ciasteczkach i przechodzi tam, dokąd użytkownik
// chciał wejść (?next=…, tylko adresy wewnątrz aplikacji), inaczej do czatu.
// Anulowanie albo błąd → /login z komunikatem po polsku (bez szczegółów z adresu).
// Strona publiczna – to właśnie tu powstaje sesja. Adres powrotu: ten sam host, pod którym
// przyszło żądanie (new URL(…, req.url)), nigdy adres z parametru.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const google = url.searchParams.get("via") === "google";
  const toLogin = (blad: string) => NextResponse.redirect(new URL(`/login?blad=${blad}`, url), 303);

  // Google/Supabase zwracają ?error=…, gdy ktoś anulował albo coś poszło nie tak.
  const providerError = url.searchParams.get("error");
  if (providerError) {
    const code = url.searchParams.get("error_code") ?? "-";
    console.error(`[auth] callback: error=${providerError.slice(0, 60)} code=${code.slice(0, 60)}`);
    return toLogin(providerError === "access_denied" ? "google-anulowano" : google ? "google" : "link");
  }

  const code = url.searchParams.get("code");
  if (code) {
    const supabase = await createAuthServerClient();
    if (!supabase) return toLogin(google ? "google" : "link");
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // Pierwsze logowanie przez Google: imię z konta do profilu (gdy profil nie ma imienia),
      // żeby agent witał po imieniu od pierwszej rozmowy. Klient z TEJ sesji → RLS, user_id ustawia baza.
      // Błąd zapisu nie blokuje logowania.
      if (google) {
        try {
          await fillProfileNameIfEmpty(greetingName(accountDisplay(data.user?.user_metadata).name), supabase);
        } catch (e) {
          console.error("[auth] callback: imię z Google do profilu –", e instanceof Error ? e.message : "błąd");
        }
      }
      return NextResponse.redirect(new URL(safeNextPath(url.searchParams.get("next")) ?? "/", url), 303);
    }
    console.error(`[auth] callback: wymiana kodu – status=${error.status ?? "?"} code=${error.code ?? "-"} – ${error.message}`);
  }
  return toLogin(google ? "google" : "link");
}
