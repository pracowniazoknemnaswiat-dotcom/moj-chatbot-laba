import { connection } from "next/server";
import { Suspense } from "react";
import { requirePageUser } from "@/lib/auth/server";
import { parseConversationId } from "@/lib/conversation-link";
import {
  loadConversation,
  loadLatestConversation,
  StorageError,
  type LoadedConversation,
} from "@/lib/conversations";
import { greetingName } from "@/lib/greeting";
import { loadProfile, ProfileError } from "@/lib/profile";
import Chat from "./chat";

export default function Page({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={null}>
      <Gate searchParams={searchParams} />
    </Suspense>
  );
}

async function Gate({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  // connection(): sesję sprawdzamy przy każdym żądaniu, nie w prerenderze.
  // Bez zalogowanego użytkownika – przekierowanie na /login, zanim dotkniemy bazy.
  await connection();
  const user = await requirePageUser();

  // Odczyt z bazy dopiero po sprawdzeniu sesji. Błąd bazy nie blokuje czatu –
  // zaczynamy pustą rozmowę i pokazujemy komunikat.
  //   ?c=12  – rozmowa nr 12 (z historii), ?new=1 – pusta rozmowa, bez parametrów – ostatnia.
  const params = await searchParams;
  const wanted = parseConversationId(params.c);
  const startEmpty = params.new === "1";
  let loaded: LoadedConversation | null = null;
  let storageError: string | null = null;
  try {
    if (wanted) {
      loaded = await loadConversation(wanted);
      if (!loaded) storageError = "Nie znaleziono tej rozmowy. Zaczynasz nową.";
    } else if (!startEmpty) {
      loaded = await loadLatestConversation();
    }
  } catch (error) {
    if (!(error instanceof StorageError)) throw error;
    storageError = error.message;
  }
  // Nowa (pusta) rozmowa: powitanie po imieniu z profilu TEJ osoby (klient z jej sesji, RLS).
  let imie: string | null = null;
  if (!loaded || loaded.messages.length === 0) {
    try {
      imie = greetingName((await loadProfile())?.name);
    } catch (error) {
      if (!(error instanceof ProfileError)) throw error;
    }
    // Zapasowo imię z konta Google (gdyby zapis do profilu się nie udał).
    imie ??= greetingName(user.name);
  }
  return (
    <Chat
      // Inna rozmowa = nowy czat (bez wiadomości z poprzednio otwartej).
      key={loaded ? `c-${loaded.id}` : "new"}
      initialConversationId={loaded?.id ?? null}
      initialMessages={loaded?.messages ?? []}
      storageError={storageError}
      userEmail={user.email}
      userName={user.name}
      userAvatarUrl={user.avatarUrl}
      greetingName={imie}
    />
  );
}
