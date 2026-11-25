import { apiUser } from "@/lib/auth/server";
import { parseConversationId } from "@/lib/conversation-link";
import { deleteConversation, StorageError } from "@/lib/conversations";

const json = (data: unknown, status = 200) => Response.json(data, { status });

// Usunięcie rozmowy razem z wiadomościami (przycisk „Usuń” na /history).
export async function DELETE(_req: Request, ctx: RouteContext<"/api/conversations/[id]">) {
  // 1. Sesja – zanim dotkniemy bazy.
  const auth = await apiUser();
  if (auth instanceof Response) return auth;

  const id = parseConversationId((await ctx.params).id);
  if (!id) return json({ error: "Nieprawidłowy numer rozmowy." }, 400);

  try {
    const deleted = await deleteConversation(id);
    // Cudza albo nieistniejąca rozmowa (RLS jej nie pokazuje) – ta sama odpowiedź, bez szczegółów.
    if (!deleted) return json({ error: "Nie znaleziono tej rozmowy." }, 404);
    return json({ ok: true });
  } catch (error) {
    if (error instanceof StorageError) return json({ error: error.message }, 503);
    throw error;
  }
}
