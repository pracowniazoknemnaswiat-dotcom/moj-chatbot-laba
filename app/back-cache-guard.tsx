"use client";

import { useEffect } from "react";

// „Wstecz” w przeglądarce potrafi pokazać stronę z pamięci (bfcache) bez pytania serwera.
// Gdy strona wraca z takiej pamięci, przeładowujemy ją: serwer sprawdzi sesję i po
// wylogowaniu przekieruje na /login, zamiast pokazać rozmowę czy profil poprzedniej osoby.
export default function BackCacheGuard() {
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);
  return null;
}
