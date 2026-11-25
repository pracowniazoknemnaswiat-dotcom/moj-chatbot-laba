// Wspólne funkcje testów na żywo (prawdziwy model, płatne wywołania).
// Wymagają uruchomionej aplikacji (npm run build && npm start) i .env.local.
// Logowanie: konto testowe Supabase (TEST_USER_EMAIL, TEST_USER_PASSWORD w .env.local),
// założone wcześniej na /login. Hasło i ciasteczka nigdzie nie są wypisywane.
import { readFileSync } from "node:fs";
import { createServerClient } from "@supabase/ssr";

function envValue(env, name) {
  return env.match(new RegExp(`^${name}=(.*)$`, "m"))?.[1]?.trim();
}

/** Loguje konto testowe i zwraca nagłówek Cookie z sesją Supabase. */
export async function login() {
  const env = readFileSync(new URL("../../.env.local", import.meta.url), "utf8");
  const [url, key, email, password] = [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "TEST_USER_EMAIL",
    "TEST_USER_PASSWORD",
  ].map((n) => envValue(env, n));
  if (!url || !key || !email || !password) {
    throw new Error("Brak NEXT_PUBLIC_SUPABASE_URL/…_PUBLISHABLE_KEY albo TEST_USER_EMAIL/TEST_USER_PASSWORD w .env.local");
  }
  const jar = new Map();
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (cookies) => {
        for (const { name, value } of cookies) {
          if (value) jar.set(name, value);
          else jar.delete(name);
        }
      },
    },
  });
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Logowanie konta testowego nieudane (${error.code ?? "błąd"})`);
  return [...jar].map(([name, value]) => `${name}=${value}`).join("; ");
}

// Nowa, osobna rozmowa w zwykłym czacie: jedna wiadomość, bez historii.
export async function askChat(base, cookie, text) {
  const res = await fetch(`${base}/api/agent`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({
      mode: "chat",
      messages: [{ id: "1", role: "user", parts: [{ type: "text", text }] }],
    }),
  });
  const raw = await res.text();
  let answer = "";
  for (const line of raw.split("\n")) {
    if (!line.startsWith("data: ") || line === "data: [DONE]") continue;
    const chunk = JSON.parse(line.slice(6));
    if (chunk.type === "text-delta") answer += chunk.delta;
    if (chunk.type === "error") answer += `[BŁĄD: ${chunk.errorText}]`;
  }
  return { http: res.status, answer: answer.trim() };
}

export async function analyze(base, cookie, message) {
  const res = await fetch(`${base}/api/agent`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ mode: "analyze", message }),
  });
  return { http: res.status, body: await res.json() };
}
