import { getDb, persistDb } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/auth";
import type { User } from "@/types";

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

// Backs /api/auth — the users table equivalent. Synthetic demo accounts only.
export const UserService = {
  byId(id: string): User | undefined {
    return getDb().users.get(id);
  },

  byEmail(email: string): User | undefined {
    const target = normalizeEmail(email);
    return Array.from(getDb().users.values()).find((u) => u.email === target);
  },

  create(input: { email: string; name: string; password: string }): { ok: boolean; user?: User; error?: string } {
    const email = normalizeEmail(input.email);
    if (this.byEmail(email)) {
      return { ok: false, error: "An account with this email already exists. Try signing in instead." };
    }
    const { passwordHash, passwordSalt } = hashPassword(input.password);
    const user: User = {
      id: `user-${getDb().users.size + 1}-${Math.floor(1000 + Math.random() * 8999)}`,
      email,
      name: input.name.trim(),
      passwordHash,
      passwordSalt,
      createdAt: new Date().toISOString(),
    };
    getDb().users.set(user.id, user);
    persistDb();
    return { ok: true, user };
  },

  authenticate(email: string, password: string): { ok: boolean; user?: User; error?: string } {
    const user = this.byEmail(email);
    // Same message either way — not revealing whether an email is registered.
    const failure = { ok: false as const, error: "That email and password don't match an account." };
    if (!user) return failure;
    if (!verifyPassword(password, user)) return failure;
    return { ok: true, user };
  },
};
