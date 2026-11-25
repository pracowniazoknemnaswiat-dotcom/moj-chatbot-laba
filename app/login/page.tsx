import { Suspense } from "react";
import { safeNextPath } from "@/lib/auth/paths";
import LoginForm from "./login-form";
import styles from "./login.module.css";

// Logowanie i zakładanie konta (Supabase Auth). Jedyna strona dostępna bez sesji
// (obok /auth/callback). Zalogowanego proxy.ts przekierowuje stąd do czatu.

const NOTICES: Record<string, string> = {
  link: "Link potwierdzający jest nieważny albo wygasł. Zaloguj się albo załóż konto jeszcze raz.",
  "google-anulowano": "Logowanie przez Google zostało anulowane. Możesz spróbować ponownie albo zalogować się e-mailem.",
  google: "Nie udało się zalogować przez Google. Spróbuj ponownie albo zaloguj się e-mailem.",
};

export default function Page({ searchParams }: PageProps<"/login">) {
  return (
    <main className={styles.main}>
      <h1>Asystent Pracowni</h1>
      <p className={styles.intro}>Zaloguj się albo załóż konto, żeby korzystać z czatu.</p>
      <Suspense fallback={<LoginForm notice={null} next={null} />}>
        <WithNotice searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function WithNotice({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { blad, next } = await searchParams;
  return (
    <LoginForm
      notice={typeof blad === "string" ? (NOTICES[blad] ?? null) : null}
      next={safeNextPath(next)}
    />
  );
}
