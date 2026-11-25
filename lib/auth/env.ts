// Publiczne ustawienia Supabase Auth (adres projektu i klucz publishable).
// Przedrostek NEXT_PUBLIC_: te dwie wartości muszą znać przeglądarka i proxy.
// Klucz TAJNY (SUPABASE_SECRET_KEY) nie jest tu używany – zostaje w lib/supabase.ts.
// Zmienne odczytane dosłownie (process.env.NEXT_PUBLIC_…), żeby Next mógł je wstawić do kodu przeglądarki.

export type SupabaseAuthEnv = { url: string; key: string };

export function supabaseAuthEnv(): SupabaseAuthEnv | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  return url && key ? { url, key } : null;
}
