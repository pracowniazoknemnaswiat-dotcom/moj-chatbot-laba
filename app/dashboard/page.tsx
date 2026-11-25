import { connection } from "next/server";
import { Suspense } from "react";
import { requirePageUser } from "@/lib/auth/server";
import Dashboard from "./dashboard";

// Asystent podróży – tylko po zalogowaniu. Bez sesji: przekierowanie na /login.
export default function Page() {
  return (
    <Suspense fallback={null}>
      <Gate />
    </Suspense>
  );
}

async function Gate() {
  // connection(): sesję sprawdzamy przy każdym żądaniu, nie w prerenderze.
  await connection();
  await requirePageUser();
  return <Dashboard />;
}
