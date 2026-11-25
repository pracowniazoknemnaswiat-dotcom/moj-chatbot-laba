// Powitanie w nowej rozmowie – imię z profilu ZALOGOWANEJ osoby (odczytane na serwerze).
// Bez bazy i bez kluczy – da się testować.

const MAX_GREETING_NAME = 40;

/** Imię do powitania: pierwsze słowo z profilu (bez znaków sterujących), albo null. */
export function greetingName(profileName: string | null | undefined): string | null {
  const name = (profileName ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim().split(/\s+/)[0] ?? "";
  if (!name || name.length > MAX_GREETING_NAME) return null;
  return name.charAt(0).toLocaleUpperCase("pl-PL") + name.slice(1);
}

export function greetingText(name: string | null): string {
  return name ? `Dzień dobry, ${name}! W czym mogę dziś pomóc?` : "Dzień dobry! W czym mogę dziś pomóc?";
}
