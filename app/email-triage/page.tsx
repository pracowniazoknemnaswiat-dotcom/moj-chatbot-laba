import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { requirePageUser } from "@/lib/auth/server";
import EmailTriage from "./email-triage";
import styles from "./email-triage.module.css";

// Triage porannej poczty biura@ – tylko po zalogowaniu (bez sesji proxy.ts i requirePageUser
// przekierowują na /login). Sortowanie: POST /api/email-triage. Niczego nie wysyłamy.
export default function Page() {
  return (
    <Suspense fallback={null}>
      <Gate />
    </Suspense>
  );
}

async function Gate() {
  await connection();
  await requirePageUser();
  return (
    <main className={styles.main}>
      <div className={styles.header}>
        <h1>Triage poczty biura</h1>
        <Link className={styles.back} href="/">
          ← Czat
        </Link>
      </div>
      <p className={styles.intro}>
        Wklej maile z porannej poczty biura@ i oddziel je linią z samymi trzema myślnikami (<code>---</code>).
        Najwyżej 10 maili naraz. Agent przypisze kategorię i priorytet i przygotuje szkic odpowiedzi. Niczego
        nie wysyła: szkic skopiujesz i wyślesz sama ze swojej poczty.
      </p>
      <EmailTriage />
    </main>
  );
}
