"use client";

import { useActionState, useState } from "react";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/messages";
import { signIn, signInWithGoogle, signUp, type AuthFormState } from "./actions";
import styles from "./login.module.css";

type Tab = "login" | "signup";

const EMPTY: AuthFormState = { error: null, info: null, email: "" };

export default function LoginForm({ notice, next }: { notice: string | null; next: string | null }) {
  const [tab, setTab] = useState<Tab>("login");
  const [loginState, loginAction, loginPending] = useActionState(signIn, EMPTY);
  const [signupState, signupAction, signupPending] = useActionState(signUp, EMPTY);

  const [googleState, googleAction, googlePending] = useActionState(signInWithGoogle, { error: null });

  const signup = tab === "signup";
  const state = signup ? signupState : loginState;
  const pending = (signup ? signupPending : loginPending) || googlePending;

  return (
    <>
      <div className={styles.tabs} role="tablist" aria-label="Logowanie lub rejestracja">
        <button type="button" role="tab" aria-selected={!signup} className={styles.tab} disabled={pending} onClick={() => setTab("login")}>
          Zaloguj się
        </button>
        <button type="button" role="tab" aria-selected={signup} className={styles.tab} disabled={pending} onClick={() => setTab("signup")}>
          Załóż konto
        </button>
      </div>

      {notice && !state.error && !state.info && !googleState.error && <p className={styles.error}>{notice}</p>}

      {/* key: osobny formularz dla każdej zakładki (pola nie przenoszą się między nimi). */}
      <form key={tab} className={styles.form} action={signup ? signupAction : loginAction}>
        {/* Dokąd wrócić po zalogowaniu – serwer i tak sprawdza, że to adres wewnątrz aplikacji. */}
        {next && <input type="hidden" name="next" value={next} />}
        <label className={styles.field}>
          <span>E-mail</span>
          <input
            className={styles.input}
            type="email"
            name="email"
            autoComplete="email"
            required
            defaultValue={state.email}
            disabled={pending}
          />
        </label>
        <label className={styles.field}>
          <span>Hasło</span>
          <input
            className={styles.input}
            type="password"
            name="password"
            autoComplete={signup ? "new-password" : "current-password"}
            required
            minLength={signup ? MIN_PASSWORD_LENGTH : undefined}
            disabled={pending}
          />
          {signup && <span className={styles.hint}>Co najmniej {MIN_PASSWORD_LENGTH} znaków.</span>}
        </label>
        <button className={styles.button} type="submit" disabled={pending}>
          {pending ? "Chwileczkę…" : signup ? "Załóż konto" : "Zaloguj się"}
        </button>
      </form>

      {state.error && (
        <p className={styles.error} role="alert">
          {state.error}
        </p>
      )}
      {state.info && (
        <p className={styles.info} role="status">
          {state.info}
        </p>
      )}

      <div className={styles.divider}>
        <span>lub</span>
      </div>
      {/* Start logowania u Google – na serwerze (akcja signInWithGoogle), potem /auth/callback. */}
      <form action={googleAction}>
        {next && <input type="hidden" name="next" value={next} />}
        <button className={styles.googleButton} type="submit" disabled={pending}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 48 48">
            <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z" />
            <path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.9-6.1z" />
            <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
          </svg>
          {googlePending ? "Chwileczkę…" : "Zaloguj przez Google"}
        </button>
      </form>
      {googleState.error && (
        <p className={styles.error} role="alert">
          {googleState.error}
        </p>
      )}
    </>
  );
}
