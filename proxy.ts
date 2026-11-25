import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/auth/proxy";

// Next.js 16: dawne middleware.ts nazywa się proxy.ts. Przy każdym żądaniu odświeża
// sesję Supabase i przekierowuje niezalogowanych na /login (szczegóły: lib/auth/proxy.ts).
// Endpointy /api/… same sprawdzają użytkownika i zwracają 401.
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    // Wszystko poza plikami statycznymi, optymalizacją obrazów i ikonami.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
