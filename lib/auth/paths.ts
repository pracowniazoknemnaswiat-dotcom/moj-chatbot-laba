// Strony dostępne bez logowania (używa proxy.ts) i bezpieczny adres powrotu po zalogowaniu.
// Wszystko inne wymaga zalogowania; endpointy /api/… nie są przekierowywane, tylko same zwracają 401.

export const LOGIN_PATH = "/login";

export function isPublicPath(pathname: string): boolean {
  return pathname === LOGIN_PATH || pathname.startsWith("/auth/");
}

/**
 * Adres powrotu po zalogowaniu (?next=…) – tylko strona WEWNĄTRZ aplikacji.
 * Odrzuca adresy zewnętrzne („https://…”, „//inna.strona”, „/\inna.strona”),
 * znaki sterujące, endpointy /api/ oraz strony logowania. null = wróć do czatu.
 */
export function safeNextPath(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 500) return null;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return null;
  if (/[\u0000-\u001f\u007f\\]/.test(raw)) return null;
  let url: URL;
  try {
    // Sprawdzenie na sztucznej bazie: wynik musi zostać na tym samym „hoście”.
    url = new URL(raw, "http://aplikacja.invalid");
  } catch {
    return null;
  }
  if (url.origin !== "http://aplikacja.invalid") return null;
  // Zakodowane znaki sterujące i ukośniki wsteczne (np. %0d%0a, %5c) też odrzucamy.
  let decoded: string;
  try {
    decoded = decodeURIComponent(`${url.pathname}${url.search}`);
  } catch {
    return null;
  }
  if (/[\u0000-\u001f\u007f\\]/.test(decoded)) return null;
  if (url.pathname.startsWith("/api/") || isPublicPath(url.pathname)) return null;
  return `${url.pathname}${url.search}`;
}

/** /login z zapamiętanym celem, np. /login?next=%2Fupload. */
export function loginPathWithNext(pathname: string, search: string): string {
  const next = safeNextPath(`${pathname}${search}`);
  return next && next !== "/" ? `${LOGIN_PATH}?next=${encodeURIComponent(next)}` : LOGIN_PATH;
}
