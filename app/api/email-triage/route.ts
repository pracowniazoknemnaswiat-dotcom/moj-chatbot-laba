import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { z } from "zod";
import { apiUser } from "@/lib/auth/server";
import { triageEmail } from "@/lib/email-triage";
import {
  MAX_EMAILS,
  MAX_EMAIL_LENGTH,
  MAX_INPUT_LENGTH,
  sortCards,
  splitEmails,
  summarize,
  type EmailCard,
  type TriageResponse,
} from "@/lib/email-triage-shared";
import { chatModelConfig } from "@/lib/model";

// POST /api/email-triage – misja „Triage poczty biura” (strona /email-triage).
// Kolejność: sesja (401) → konfiguracja → treść żądania → podział na maile → model.
// Niczego nie wysyła: wynik to karty do przeczytania przez człowieka.

// 10 maili, po jednym wywołaniu modelu (kilka naraz) – więcej czasu niż domyślnie.
export const maxDuration = 120;

/** Ile maili przetwarzamy jednocześnie (żeby nie przekroczyć limitów OpenRoutera). */
const CONCURRENCY = 4;

const requestSchema = z.strictObject({ text: z.string() });

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  // 1. Sesja – zanim przeczytamy treść i zanim wywołamy model.
  const auth = await apiUser();
  if (auth instanceof Response) return auth;

  const config = chatModelConfig();
  if (!config) {
    return json({ error: "Brak konfiguracji modelu na serwerze (OPENROUTER_API_KEY / OPENROUTER_MODEL)." }, 500);
  }

  const parsed = requestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "Nieprawidłowe żądanie. Wysyłany jest tylko wklejony tekst maili." }, 400);
  if (parsed.data.text.length > MAX_INPUT_LENGTH) {
    return json({ error: `Tekst jest za długi (limit ${MAX_INPUT_LENGTH} znaków).` }, 400);
  }

  const maile = splitEmails(parsed.data.text);
  if (maile.length === 0) return json({ error: "Wklej przynajmniej jeden mail." }, 400);
  if (maile.length > MAX_EMAILS) {
    return json(
      { error: `Wklejono ${maile.length} maili – najwyżej ${MAX_EMAILS} naraz. Podziel pocztę na mniejsze porcje.` },
      400,
    );
  }

  const model = createOpenRouter({ apiKey: config.apiKey })(config.modelId, {
    // Jak w „Analizie wiadomości”: dostawca bez JSON Schema = czytelny błąd, nie cichy brak pól.
    provider: { require_parameters: true },
    structuredOutputs: { strict: true },
  });

  // Każdy mail osobno; zbyt długi dostaje kartę z błędem, reszta działa dalej.
  const karty: EmailCard[] = new Array(maile.length);
  let next = 0;
  async function worker() {
    while (next < maile.length) {
      const i = next++;
      karty[i] =
        maile[i].length > MAX_EMAIL_LENGTH
          ? { ok: false, numer: i + 1, blad: `Ten mail jest za długi (limit ${MAX_EMAIL_LENGTH} znaków). Skróć go, np. usuń cytowaną wcześniejszą korespondencję.` }
          : await triageEmail(model, maile[i], i + 1);
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, maile.length) }, worker));

  const response: TriageResponse = { karty: sortCards(karty), podsumowanie: summarize(karty) };
  return json(response);
}
