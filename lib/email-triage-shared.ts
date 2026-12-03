// Triage porannej poczty biura – część wspólna dla serwera i przeglądarki (bez modelu, bez bazy).

export const MAX_EMAILS = 10;
export const MAX_EMAIL_LENGTH = 4000;
/** Cały wklejony tekst: 10 maili + separatory, z zapasem. */
export const MAX_INPUT_LENGTH = MAX_EMAILS * MAX_EMAIL_LENGTH + 1000;

export const CATEGORIES = [
  "zapisy i ceny",
  "organizacja zajęć",
  "płatności i faktury",
  "rekrutacja trenerów",
  "skarga",
  "inne",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const PRIORITIES = ["wysoki", "średni", "niski"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const SIGNATURE = "Biuro Pracowni z Oknem na Świat";
/** Znacznik luki w szkicu: [DO UZUPEŁNIENIA: czego brakuje]. */
export const GAP_PATTERN = /\[DO UZUPEŁNIENIA:[^\]]*\]/u;

export type EmailTriage = {
  nadawca: string;
  temat: string;
  kategoria: Category;
  priorytet: Priority;
  uzasadnienie: string;
  szkic: string;
};

export type EmailCard =
  | {
      ok: true;
      /** Numer maila we wklejonym tekście (od 1). */
      numer: number;
      wynik: EmailTriage;
      /** Tytuły dokumentów z linii „📎 Źródło” (tylko te, które serwer znalazł w bazie). */
      zrodla: string[];
      /** Uwagi kontroli serwera do przeczytania przed wysłaniem. */
      uwagi: string[];
    }
  | { ok: false; numer: number; blad: string };

export type TriageResponse = {
  karty: EmailCard[];
  podsumowanie: Record<Priority, number> & { bledy: number };
};

/**
 * Dzieli wklejony tekst na maile: separator to linia z samymi trzema myślnikami (---),
 * dopuszczalne spacje wokół. Puste kawałki pomijamy.
 */
export function splitEmails(text: string): string[] {
  return text
    .replace(/\r\n?/g, "\n")
    .split(/^[ \t]*---[ \t]*$/m)
    .map((m) => m.trim())
    .filter(Boolean);
}

const PRIORITY_ORDER: Record<Priority, number> = { wysoki: 0, średni: 1, niski: 2 };

/**
 * Kolejność kart: od najwyższego priorytetu. Karty z błędem na samej górze – ich priorytetu
 * nie znamy, a to może być pilna skarga. W obrębie grupy – kolejność z wklejonego tekstu.
 */
export function sortCards(cards: EmailCard[]): EmailCard[] {
  const rank = (c: EmailCard) => (c.ok ? PRIORITY_ORDER[c.wynik.priorytet] + 1 : 0);
  return [...cards].sort((a, b) => rank(a) - rank(b) || a.numer - b.numer);
}

export function summarize(cards: EmailCard[]): TriageResponse["podsumowanie"] {
  const s = { wysoki: 0, średni: 0, niski: 0, bledy: 0 };
  for (const c of cards) {
    if (c.ok) s[c.wynik.priorytet]++;
    else s.bledy++;
  }
  return s;
}

const TIME_ZONE = "Europe/Warsaw";

function formatDay(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("pl-PL", { timeZone, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(date);
}

/**
 * Dzisiejsza data dla modelu (czas Europe/Warsaw) + rozpisane najbliższe dni, żeby „jutro”,
 * „do piątku” i „w ciągu 3 dni” liczył bez własnych obliczeń kalendarza.
 */
export function dateContext(now: Date = new Date()): string {
  // Dzień kalendarzowy w Warszawie → południe UTC tego dnia (dodawanie dni bez problemów ze zmianą czasu).
  const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" })
    .format(now)
    .split("-")
    .map(Number);
  const day = (offset: number) => formatDay(new Date(Date.UTC(y, m - 1, d + offset, 12)), "UTC");
  const next = Array.from({ length: 7 }, (_, i) => `- ${i === 0 ? "dziś" : i === 1 ? "jutro" : i === 2 ? "pojutrze" : `za ${i} dni`}: ${day(i)}`);
  return [
    `Dzisiejsza data (czas polski, ${TIME_ZONE}): ${day(0)}.`,
    "Najbliższe dni – używaj ich do liczenia terminów z maila („jutro”, „do piątku”, „w przyszły wtorek”):",
    ...next,
    `„Termin w ciągu 3 dni” = od dziś do ${day(3)} włącznie.`,
  ].join("\n");
}

const SOURCE_LINE_RE = /^\s*[*_]*📎\s*Źródło:/u;

/** Szkic bez linii „📎 Źródło: …” – do pokazania i do skopiowania. */
export function draftBody(draft: string): string {
  return draft
    .split("\n")
    .filter((l) => !SOURCE_LINE_RE.test(l))
    .join("\n")
    .trim();
}

/** Liczba zdań w tekście (bez podpisu i bez pustych linii). */
export function sentenceCount(text: string): number {
  return text
    .replace(SIGNATURE, "")
    .split(/(?<=[.!?…])\s+|\n+/)
    .map((s) => s.trim())
    // Bez zwrotów grzecznościowych: „Dzień dobry,”, „Szanowna Pani,”, „Z poważaniem”.
    .filter((s) => /\p{L}/u.test(s) && !(s.endsWith(",") && s.length < 40))
    .filter((s) => !/^(z poważaniem|pozdrawiam(y)?|serdecznie pozdrawiam(y)?)[,.!]?$/iu.test(s))
    .length;
}
