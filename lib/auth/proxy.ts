import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseAuthEnv } from "./env";
import { isPublicPath, LOGIN_PATH, loginPathWithNext, safeNextPath } from "./paths";

// Odświeżanie sesji Supabase przy każdym żądaniu (wywoływane z proxy.ts) i przekierowania:
//   - niezalogowany na stronie (poza /login i /auth/…) → /login?next=<dokąd chciał wejść>,
//   - zalogowany na /login → zapamiętany cel (tylko wewnątrz aplikacji) albo czat (/).
// Strony z danymi użytkownika dostają „no-store”: przeglądarka nie trzyma ich kopii,
// więc po wylogowaniu „Wstecz” nie pokaże cudzej rozmowy, historii ani profilu.
// Endpointy /api/… nie są przekierowywane – same zwracają 401 (lib/auth/server.ts: apiUser).

const CACHE_HEADERS = ["cache-control", "expires", "pragma"];
const NO_STORE = "private, no-cache, no-store, max-age=0, must-revalidate";

/** Przekierowanie, które zachowuje odświeżone ciasteczka sesji i nagłówki przeciw cache. */
function redirectKeepingSession(request: NextRequest, from: NextResponse, pathname: string) {
  const redirect = NextResponse.redirect(new URL(pathname, request.url));
  for (const cookie of from.cookies.getAll()) redirect.cookies.set(cookie);
  for (const name of CACHE_HEADERS) {
    const value = from.headers.get(name);
    if (value) redirect.headers.set(name, value);
  }
  return redirect;
}

export async function updateSession(request: NextRequest): Promise<NextResponse> {
  let response = NextResponse.next({ request });
  const env = supabaseAuthEnv();
  // Bez ustawień nie odświeżamy sesji; strony i endpointy same odmówią dostępu.
  if (!env) return response;

  const supabase = createServerClient(env.url, env.key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        // Odświeżony token: do żądania (dla Server Components) i do odpowiedzi (dla przeglądarki).
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        // Cache-Control / Expires / Pragma – odpowiedzi z sesją nie mogą trafić do cache CDN.
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
      },
    },
  });

  // Weryfikacja i odświeżenie sesji – od razu po utworzeniu klienta, przed jakimkolwiek
  // innym kodem (inaczej odświeżony token może się nie zapisać i użytkownik zostanie wylogowany).
  const { data } = await supabase.auth.getClaims();
  const loggedIn = typeof data?.claims?.sub === "string" && data.claims.sub !== "";

  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/api/")) return response;
  if (!loggedIn && !isPublicPath(pathname)) {
    return redirectKeepingSession(request, response, loginPathWithNext(pathname, request.nextUrl.search));
  }
  if (loggedIn && pathname === LOGIN_PATH) {
    // Zanim odeślemy z /login, upewniamy się u Supabase, że sesja nadal istnieje
    // (po wylogowaniu token ma jeszcze ważny podpis – bez tego byłaby pętla przekierowań:
    // strona odsyła na /login, a /login z powrotem na stronę).
    const { data: fresh, error } = await supabase.auth.getUser();
    if (!error && fresh.user) {
      return redirectKeepingSession(request, response, safeNextPath(request.nextUrl.searchParams.get("next")) ?? "/");
    }
  }
  // Strona z danymi zalogowanej osoby – bez kopii w przeglądarce i pośrednikach.
  if (!isPublicPath(pathname)) {
    response.headers.set("Cache-Control", NO_STORE);
    response.headers.set("Expires", "0");
    response.headers.set("Pragma", "no-cache");
  }

  // Zwracamy TĘ odpowiedź, którą ostatnio zbudował setAll – inaczej zgubimy odświeżone ciasteczka.
  return response;
}
