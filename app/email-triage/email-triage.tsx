"use client";

import { useState } from "react";
import {
  MAX_EMAILS,
  draftBody,
  splitEmails,
  type EmailCard,
  type Priority,
  type TriageResponse,
} from "@/lib/email-triage-shared";
import styles from "./email-triage.module.css";

const PRIORITY_CLASS: Record<Priority, string> = {
  wysoki: styles.high,
  średni: styles.medium,
  niski: styles.low,
};

const PLACEHOLDER = `Od: Anna Kowalska <anna@example.com>
Temat: Odwołanie jutrzejszych zajęć
Dzień dobry, syn jest chory, czy możemy odwołać jutrzejsze zajęcia?
---
Od: ...
Temat: ...
...`;

export default function EmailTriage() {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<TriageResponse | null>(null);

  const count = splitEmails(text).length;

  async function sort() {
    setBusy(true);
    setError(null);
    setData(null);
    try {
      const res = await fetch("/api/email-triage", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const body = await res.json().catch(() => null);
      if (res.status === 401) {
        setError("Sesja wygasła. Odśwież stronę i zaloguj się ponownie.");
      } else if (!res.ok || !body || !Array.isArray(body.karty)) {
        setError(body?.error ?? "Nie udało się posortować poczty. Spróbuj ponownie za chwilę.");
      } else {
        setData(body as TriageResponse);
      }
    } catch {
      setError("Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <textarea
        className={styles.input}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={PLACEHOLDER}
        rows={16}
        disabled={busy}
        aria-label="Maile do posortowania"
      />
      <div className={styles.actions}>
        <button className={styles.button} type="button" onClick={sort} disabled={busy || count === 0 || count > MAX_EMAILS}>
          {busy ? "Agent sortuje…" : "Posortuj"}
        </button>
        <span className={count > MAX_EMAILS ? styles.countError : styles.count}>
          {count === 0 ? "" : `Maili: ${count}${count > MAX_EMAILS ? ` – najwyżej ${MAX_EMAILS} naraz` : ""}`}
        </span>
      </div>

      {busy && (
        <p className={styles.status} role="status">
          Agent sortuje… Każdy mail to osobne zapytanie, więc może to potrwać do minuty.
        </p>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      {data && (
        <section aria-label="Wyniki">
          <p className={styles.summary}>
            <span className={styles.high}>Wysoki: {data.podsumowanie.wysoki}</span>
            <span className={styles.medium}>Średni: {data.podsumowanie.średni}</span>
            <span className={styles.low}>Niski: {data.podsumowanie.niski}</span>
            {data.podsumowanie.bledy > 0 && <span className={styles.failed}>Błędy: {data.podsumowanie.bledy}</span>}
          </p>
          {data.karty.map((card) => (
            <Card key={card.numer} card={card} />
          ))}
        </section>
      )}
    </>
  );
}

function Card({ card }: { card: EmailCard }) {
  const [copied, setCopied] = useState<"ok" | "error" | null>(null);

  if (!card.ok) {
    return (
      <article className={`${styles.card} ${styles.cardFailed}`}>
        <p className={styles.meta}>Mail {card.numer}</p>
        <p className={styles.error}>⚠️ {card.blad}</p>
      </article>
    );
  }

  const { wynik } = card;
  const szkic = draftBody(wynik.szkic);

  async function copy() {
    try {
      await navigator.clipboard.writeText(szkic);
      setCopied("ok");
    } catch {
      setCopied("error");
    }
    setTimeout(() => setCopied(null), 2500);
  }

  return (
    <article className={styles.card}>
      <div className={styles.cardHeader}>
        <span className={`${styles.badge} ${PRIORITY_CLASS[wynik.priorytet]}`}>{wynik.priorytet}</span>
        <span className={styles.category}>{wynik.kategoria}</span>
        <span className={styles.meta}>Mail {card.numer}</span>
      </div>
      <h2 className={styles.subject}>{wynik.temat || "(bez tematu)"}</h2>
      <p className={styles.sender}>Od: {wynik.nadawca || "nieznany"}</p>
      <p className={styles.reason}>
        <strong>Dlaczego ten priorytet:</strong> {wynik.uzasadnienie}
      </p>
      <div className={styles.draft}>{szkic}</div>
      {card.zrodla.length > 0 && <p className={styles.source}>📎 Źródło: {card.zrodla.join(", ")}</p>}
      {card.uwagi.length > 0 && (
        <div className={styles.checks}>
          <strong>Sprawdź przed wysłaniem:</strong>
          <ul>
            {card.uwagi.map((u) => (
              <li key={u}>{u}</li>
            ))}
          </ul>
        </div>
      )}
      <button className={styles.copy} type="button" onClick={copy}>
        {copied === "ok" ? "Skopiowano ✓" : copied === "error" ? "Nie udało się skopiować" : "Kopiuj szkic"}
      </button>
    </article>
  );
}
