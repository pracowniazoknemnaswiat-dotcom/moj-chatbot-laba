// Imię i avatar do nagłówka – z danych konta zalogowanej osoby (user_metadata z Supabase Auth).
// Bez bazy i bez kluczy – da się testować.
//
// Pola sprawdzone na prawdziwym koncie Google (Supabase kopiuje je z profilu Google):
//   full_name / name – imię i nazwisko, avatar_url / picture – adres zdjęcia.
// UWAGA: user_metadata może zmienić sam użytkownik (auth.updateUser), więc służy WYŁĄCZNIE
// do wyświetlania – nigdy do uprawnień ani do ustalania, czyje dane pokazać.

const MAX_DISPLAY_NAME = 60;
const MAX_AVATAR_URL = 1000;

export type AccountDisplay = { name: string | null; avatarUrl: string | null };

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const clean = value.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  return clean && clean.length <= max ? clean : null;
}

/** Tylko https – żadnych javascript:, data: ani http. */
export function safeAvatarUrl(value: unknown): string | null {
  const raw = text(value, MAX_AVATAR_URL);
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function accountDisplay(metadata: unknown): AccountDisplay {
  const m = metadata && typeof metadata === "object" ? (metadata as Record<string, unknown>) : {};
  return {
    name: text(m.full_name, MAX_DISPLAY_NAME) ?? text(m.name, MAX_DISPLAY_NAME),
    avatarUrl: safeAvatarUrl(m.avatar_url) ?? safeAvatarUrl(m.picture),
  };
}
