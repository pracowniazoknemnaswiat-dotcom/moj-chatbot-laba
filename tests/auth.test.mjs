import assert from "node:assert/strict";
import test from "node:test";
import { authErrorMessage, emailProblem, MIN_PASSWORD_LENGTH, passwordProblem } from "../lib/auth/messages.ts";
import { isPublicPath } from "../lib/auth/paths.ts";

test("komunikaty po polsku: złe hasło, konto istnieje, za krótkie/słabe hasło", () => {
  assert.equal(authErrorMessage({ code: "invalid_credentials" }, { signup: false }), "Nieprawidłowy e-mail lub hasło.");
  assert.match(authErrorMessage({ code: "user_already_exists" }, { signup: true }), /już istnieje/);
  assert.match(authErrorMessage({ code: "email_exists" }, { signup: true }), /już istnieje/);
  assert.match(authErrorMessage({ code: "weak_password" }, { signup: true }), /za słabe/);
  assert.match(authErrorMessage({ code: "email_not_confirmed" }, { signup: false }), /potwierdź adres e-mail/);
  assert.match(authErrorMessage({ code: "over_request_rate_limit" }, { signup: false }), /Za dużo prób/);
  assert.match(authErrorMessage(undefined, { signup: true }), /Nie udało się założyć konta/);
});

test("błędy bez kodu: zły klucz, brak połączenia, awaria Supabase, mail potwierdzający", () => {
  const zlyKlucz = authErrorMessage({ name: "AuthApiError", status: 401, message: "Invalid API key" }, { signup: true });
  assert.match(zlyKlucz, /Supabase odrzucił klucz aplikacji.*NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY/);
  assert.match(authErrorMessage({ name: "AuthRetryableFetchError", status: 0, message: "fetch failed" }, { signup: true }), /Brak połączenia/);
  assert.match(authErrorMessage({ status: 500, code: "unexpected_failure", message: "Error sending confirmation email" }, { signup: true }), /maila potwierdzającego/);
  assert.match(authErrorMessage({ status: 503, message: "upstream" }, { signup: false }), /chwilowy problem/);
  assert.match(authErrorMessage({ status: 422, message: "Password should be at least 6 characters." }, { signup: true }), /za krótkie/);
});

test("hasło: przy zakładaniu konta co najmniej 8 znaków", () => {
  assert.equal(MIN_PASSWORD_LENGTH, 8);
  assert.match(passwordProblem("1234567", { signup: true }), /za krótkie.*8 znaków/);
  assert.equal(passwordProblem("12345678", { signup: true }), null);
  assert.equal(passwordProblem("", { signup: false }), "Wpisz hasło.");
  // Przy logowaniu nie podpowiadamy zasad hasła – decyduje Supabase.
  assert.equal(passwordProblem("krótkie", { signup: false }), null);
});

test("e-mail: pusty i niepoprawny", () => {
  assert.equal(emailProblem(""), "Wpisz adres e-mail.");
  assert.match(emailProblem("marta@"), /poprawny adres/);
  assert.equal(emailProblem("marta@example.com"), null);
});

test("bez logowania dostępne tylko /login i /auth/…", () => {
  assert.ok(isPublicPath("/login"));
  assert.ok(isPublicPath("/auth/callback"));
  for (const p of ["/", "/history", "/profile", "/upload", "/dashboard", "/login-x"]) {
    assert.ok(!isPublicPath(p), p);
  }
});

import { loginPathWithNext, safeNextPath } from "../lib/auth/paths.ts";

test("powrót po zalogowaniu: tylko adresy wewnątrz aplikacji", () => {
  assert.equal(safeNextPath("/upload"), "/upload");
  assert.equal(safeNextPath("/?c=12"), "/?c=12");
  assert.equal(safeNextPath("/history?x=1#kotwica"), "/history?x=1");
  for (const zly of [
    "https://zla.strona/", "//zla.strona", "/\\zla.strona", "/%5Czla.strona", "javascript:alert(1)", "upload",
    "/api/agent", "/login", "/auth/callback", "/%0d%0aSet-Cookie:x", "/\u0000", "", null, 42,
  ]) {
    assert.equal(safeNextPath(zly), null, String(zly));
  }
});

test("przekierowanie na /login zapamiętuje cel", () => {
  assert.equal(loginPathWithNext("/upload", ""), "/login?next=%2Fupload");
  assert.equal(loginPathWithNext("/", "?c=5"), "/login?next=%2F%3Fc%3D5");
  assert.equal(loginPathWithNext("/", ""), "/login");
});

import { readFileSync } from "node:fs";

test("rozmowy i profil idą przez klienta zalogowanej osoby (RLS), nie przez klucz secret", () => {
  for (const plik of ["lib/conversations.ts", "lib/profile.ts"]) {
    const kod = readFileSync(new URL(`../${plik}`, import.meta.url), "utf8");
    assert.ok(kod.includes("createAuthServerClient"), `${plik}: brak klienta użytkownika`);
    assert.ok(!/from "\.\/supabase"|getSupabase\(/.test(kod), `${plik}: używa klucza secret`);
    assert.ok(!/user_id/.test(kod.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "")), `${plik}: kod sam ustawia user_id`);
  }
});

import { greetingName, greetingText } from "../lib/greeting.ts";

test("powitanie: imię z profilu albo ogólne", () => {
  assert.equal(greetingText(greetingName("marta")), "Dzień dobry, Marta! W czym mogę dziś pomóc?");
  assert.equal(greetingName("Anna Maria Nowak"), "Anna");
  assert.equal(greetingName("  \u0000  "), null);
  assert.equal(greetingName(null), null);
  assert.equal(greetingText(null), "Dzień dobry! W czym mogę dziś pomóc?");
});

import { accountDisplay, safeAvatarUrl } from "../lib/auth/account.ts";

test("nagłówek: imię i avatar z danych konta Google, tylko bezpieczne adresy", () => {
  const google = { full_name: "Anna Nowak", name: "Anna Nowak", avatar_url: "https://lh3.googleusercontent.com/a/x=s96-c", picture: "https://lh3.googleusercontent.com/a/x=s96-c" };
  assert.deepEqual(accountDisplay(google), { name: "Anna Nowak", avatarUrl: "https://lh3.googleusercontent.com/a/x=s96-c" });
  assert.deepEqual(accountDisplay({ name: "Ola", picture: "https://example.com/p.png" }), { name: "Ola", avatarUrl: "https://example.com/p.png" });
  // Konto e-mail (bez danych Google) – nic nie wymyślamy.
  assert.deepEqual(accountDisplay({}), { name: null, avatarUrl: null });
  assert.deepEqual(accountDisplay(null), { name: null, avatarUrl: null });
  assert.equal(safeAvatarUrl("javascript:alert(1)"), null);
  assert.equal(safeAvatarUrl("data:image/png;base64,AAAA"), null);
  assert.equal(safeAvatarUrl("http://example.com/a.png"), null);
  assert.equal(accountDisplay({ full_name: "x".repeat(61) }).name, null);
});
