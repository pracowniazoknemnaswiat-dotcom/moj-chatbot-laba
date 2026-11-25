"use client";

import { useTransition } from "react";
import { signOut } from "./login/actions";

// „Wyloguj”: serwer unieważnia sesję (akcja signOut), potem PEŁNE przeładowanie na /login.
// location.replace czyści stan Reacta i pamięć nawigacji Next.js (rozmowa, historia, profil
// znikają z ekranu), a „replace” nie zostawia strony czatu w historii przeglądarki.
export default function LogoutButton({ className }: { className?: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      className={className}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          try {
            await signOut();
          } finally {
            window.location.replace("/login");
          }
        })
      }
    >
      {pending ? "Wylogowuję…" : "Wyloguj"}
    </button>
  );
}
