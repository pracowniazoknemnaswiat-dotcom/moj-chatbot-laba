import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { requirePageUser } from "@/lib/auth/server";
import { NEW_CONVERSATION_HREF } from "@/lib/conversation-link";
import { listConversations, StorageError } from "@/lib/conversations";
import ConversationList, { type ConversationItem } from "./conversation-list";
import styles from "./history.module.css";

// Historia rozmów – tylko po zalogowaniu. Bez sesji: przekierowanie na
// /login, zanim dotkniemy bazy.
export default function Page() {
  return (
    <Suspense fallback={null}>
      <History />
    </Suspense>
  );
}

const DATE_FORMAT = new Intl.DateTimeFormat("pl-PL", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Warsaw",
});

async function History() {
  await connection();
  await requirePageUser();

  let items: ConversationItem[] = [];
  let storageError: string | null = null;
  try {
    items = (await listConversations()).map((c) => ({
      id: c.id,
      title: c.title,
      date: DATE_FORMAT.format(new Date(c.createdAt)),
      messageCount: c.messageCount,
    }));
  } catch (error) {
    if (!(error instanceof StorageError)) throw error;
    storageError = error.message;
  }

  return (
    <main className={styles.main}>
      <div className={styles.header}>
        <h1>Historia rozmów</h1>
        <Link className={styles.back} href="/">
          ← Czat
        </Link>
        <Link className={styles.newButton} href={NEW_CONVERSATION_HREF}>
          ➕ Nowa rozmowa
        </Link>
      </div>

      {storageError ? (
        <p className={styles.error}>{storageError}</p>
      ) : (
        <ConversationList initial={items} />
      )}
    </main>
  );
}
