"use client";

import { useState } from "react";
import styles from "./page.module.css";

/**
 * Avatar w nagłówku: zdjęcie z konta (Google) zwykłym <img>, a gdy go nie ma albo się nie
 * wczyta – kółko z pierwszą literą imienia (nigdy pusty obrazek).
 * referrerPolicy="no-referrer": serwer zdjęć Google odrzuca żądania z obcym nagłówkiem Referer.
 */
export default function AccountAvatar({ url, name }: { url: string | null; name: string | null }) {
  const [broken, setBroken] = useState(false);
  const letter = (name ?? "").trim().charAt(0).toLocaleUpperCase("pl-PL") || "?";

  if (url && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        className={styles.avatar}
        src={url}
        alt=""
        width={28}
        height={28}
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        // Błąd mógł wystąpić, zanim React podpiął onError (obrazek z HTML z serwera).
        ref={(img) => {
          if (img?.complete && img.naturalWidth === 0) setBroken(true);
        }}
      />
    );
  }
  return (
    <span className={styles.avatarLetter} aria-hidden="true">
      {letter}
    </span>
  );
}
