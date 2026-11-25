import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { requirePageUser } from "@/lib/auth/server";
import { loadProfile, ProfileError } from "@/lib/profile";
import ProfileEditor, { type ProfileData } from "./profile-editor";
import styles from "./profile.module.css";

// Profil użytkownika (pamięć agenta) – tylko po zalogowaniu. Bez sesji
// przekierowanie na /login, zanim dotkniemy bazy. Zmiany: /api/profile.
export default function Page() {
  return (
    <Suspense fallback={null}>
      <Profile />
    </Suspense>
  );
}

async function Profile() {
  await connection();
  await requirePageUser();

  let profile: ProfileData = { name: null, preferences: {} };
  let error: string | null = null;
  try {
    profile = (await loadProfile()) ?? profile;
  } catch (e) {
    if (!(e instanceof ProfileError)) throw e;
    error = e.message;
  }

  return (
    <main className={styles.main}>
      <div className={styles.header}>
        <h1>Mój profil</h1>
        <Link className={styles.back} href="/">
          ← Czat
        </Link>
      </div>
      <p className={styles.intro}>
        To pamięta o Tobie asystent Pracowni. Możesz to poprawić tutaj albo po prostu
        napisać w czacie, np. „wolę szczegółowe odpowiedzi”.
      </p>

      {error ? <p className={styles.error}>{error}</p> : <ProfileEditor initial={profile} />}
    </main>
  );
}
