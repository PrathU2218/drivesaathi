// Demo authentication. Server-only (imports next/headers and node:crypto).
//
// Scope, deliberately: this proves the product idea "your application
// belongs to your account and can be retrieved securely across visits". It
// is NOT an identity system. There is no Aadhaar, no OTP, no government
// verification, and no real citizen identity anywhere in it — accounts are
// synthetic email/password pairs created inside the demo.
//
// What it does do properly, because getting these wrong would make the
// ownership demo meaningless:
//   - passwords are never stored, only a scrypt hash with a per-user salt
//   - the session cookie is HMAC-signed, so a user cannot edit the cookie
//     to become a different user id
//   - the cookie is httpOnly + sameSite=lax, so client JS never sees it
//   - comparisons use timingSafeEqual

import { cookies } from "next/headers";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import type { User } from "@/types";
import { UserService } from "@/lib/services/userService";

const AUTH_COOKIE = "ds_auth";
const SESSION_DAYS = 30;

// A generated fallback keeps local `npm run dev` working with no setup while
// still never shipping a hardcoded secret: set DS_AUTH_SECRET in .env.local
// for a session that survives a server restart.
const SECRET =
  process.env.DS_AUTH_SECRET ??
  (process.env.VITEST ? "drivesaathi-test-secret" : randomBytes(32).toString("hex"));

export function hashPassword(password: string, salt?: string): { passwordHash: string; passwordSalt: string } {
  const passwordSalt = salt ?? randomBytes(16).toString("hex");
  const passwordHash = scryptSync(password, passwordSalt, 64).toString("hex");
  return { passwordHash, passwordSalt };
}

export function verifyPassword(password: string, user: Pick<User, "passwordHash" | "passwordSalt">): boolean {
  const { passwordHash } = hashPassword(password, user.passwordSalt);
  const a = Buffer.from(passwordHash, "hex");
  const b = Buffer.from(user.passwordHash, "hex");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function sign(payload: string): string {
  return createHmac("sha256", SECRET).update(payload).digest("hex");
}

export function createToken(userId: string, expiresAtMs?: number): string {
  const exp = expiresAtMs ?? Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  const payload = `${userId}.${exp}`;
  return `${payload}.${sign(payload)}`;
}

// Returns the user id only if the signature is valid and the token has not
// expired. Any tampering with the id or the expiry invalidates the HMAC.
export function readToken(token: string | undefined): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [userId, exp, signature] = parts;
  const expected = sign(`${userId}.${exp}`);
  const a = Buffer.from(signature, "hex");
  const b = Buffer.from(expected, "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  if (!Number.isFinite(Number(exp)) || Number(exp) < Date.now()) return null;
  return userId;
}

export async function setAuthCookie(userId: string): Promise<void> {
  const store = await cookies();
  store.set(AUTH_COOKIE, createToken(userId), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function clearAuthCookie(): Promise<void> {
  const store = await cookies();
  store.set(AUTH_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
}

export async function getCurrentUser(): Promise<User | null> {
  const store = await cookies();
  const userId = readToken(store.get(AUTH_COOKIE)?.value);
  if (!userId) return null;
  return UserService.byId(userId) ?? null;
}

// Public shape — never leaks the hash or salt to the client.
export function publicUser(user: User): { id: string; email: string; name: string } {
  return { id: user.id, email: user.email, name: user.name };
}
