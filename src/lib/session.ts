import { cookies } from "next/headers";
import { randomUUID } from "crypto";

const COOKIE_NAME = "ds_session";

// Lightweight anonymous session — enough to keep one demo journey's state on
// the server without requiring the citizen to create an account. No PII is
// ever stored against this id.
export async function getOrCreateSessionId(): Promise<string> {
  const store = await cookies();
  const existing = store.get(COOKIE_NAME)?.value;
  if (existing) return existing;
  const id = randomUUID();
  store.set(COOKIE_NAME, id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return id;
}
