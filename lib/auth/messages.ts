// Polskie komunikaty dla formularzy logowania i rejestracji (bez Supabase – da się testować).

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 72; // limit Supabase (bcrypt)

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function emailProblem(email: string): string | null {
  if (!email) return "Wpisz adres e-mail.";
  if (email.length > 254 || !EMAIL.test(email)) return "To nie wygląda na poprawny adres e-mail.";
  return null;
}

export function passwordProblem(password: string, { signup }: { signup: boolean }): string | null {
  if (!password) return "Wpisz hasło.";
  if (signup && password.length < MIN_PASSWORD_LENGTH) {
    return `Hasło jest za krótkie – musi mieć co najmniej ${MIN_PASSWORD_LENGTH} znaków.`;
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return `Hasło jest za długie – może mieć najwyżej ${MAX_PASSWORD_LENGTH} znaki.`;
  }
  return null;
}

/** Najważniejsze pola błędu Supabase Auth (AuthError). */
export type AuthErrorInfo = { code?: string; status?: number; message?: string; name?: string };

/**
 * Błąd Supabase Auth → konkretny komunikat po polsku. Najpierw kod (error.code),
 * a dla błędów bez kodu – status i treść (np. 401 „Invalid API key”, brak połączenia).
 */
export function authErrorMessage(error: AuthErrorInfo | undefined, { signup }: { signup: boolean }): string {
  const message = error?.message ?? "";
  if (/invalid api key|no api key/i.test(message)) {
    return "Logowanie jest źle skonfigurowane: Supabase odrzucił klucz aplikacji (NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY). Daj znać osobie, która konfiguruje aplikację.";
  }
  if (error?.name === "AuthRetryableFetchError" || error?.status === 0) {
    return "Brak połączenia z usługą logowania (Supabase). Sprawdź internet i spróbuj ponownie za chwilę.";
  }
  if (/error sending (confirmation|recovery|magic link) e?mail/i.test(message)) {
    return "Konta nie udało się dokończyć: Supabase nie wysłał maila potwierdzającego. Spróbuj ponownie później albo daj znać osobie, która konfiguruje aplikację.";
  }
  if (/password should be at least/i.test(message)) {
    return `Hasło jest za krótkie – musi mieć co najmniej ${MIN_PASSWORD_LENGTH} znaków.`;
  }
  switch (error?.code) {
    case "invalid_credentials":
      return "Nieprawidłowy e-mail lub hasło.";
    case "email_not_confirmed":
      return "Najpierw potwierdź adres e-mail – kliknij link z wiadomości, którą wysłaliśmy po założeniu konta.";
    case "user_already_exists":
    case "email_exists":
      return "Konto z tym adresem e-mail już istnieje. Zaloguj się w zakładce „Zaloguj się”.";
    case "weak_password":
      return `Hasło jest za słabe – użyj co najmniej ${MIN_PASSWORD_LENGTH} znaków, najlepiej liter i cyfr.`;
    case "email_address_invalid":
      return "Ten adres e-mail nie jest akceptowany. Sprawdź, czy jest wpisany poprawnie.";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "Za dużo prób w krótkim czasie. Spróbuj ponownie za kilka minut.";
    case "signup_disabled":
      return "Zakładanie nowych kont jest wyłączone.";
    default:
      if (error?.status && error.status >= 500) {
        return "Usługa logowania (Supabase) ma chwilowy problem. Spróbuj ponownie za kilka minut.";
      }
      return signup
        ? "Nie udało się założyć konta. Spróbuj ponownie za chwilę."
        : "Nie udało się zalogować. Spróbuj ponownie za chwilę.";
  }
}
