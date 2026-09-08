import { describe, it, expect } from "vitest";
import { randomUUID } from "crypto";
import { UserService } from "@/lib/services/userService";
import { MockApplicationService } from "@/lib/services/applicationService";
import { createToken, hashPassword, readToken, verifyPassword } from "@/lib/auth";
import { getDb } from "@/lib/db";

function makeUser(email = `${randomUUID()}@example.com`) {
  const result = UserService.create({ email, name: "Demo Citizen", password: "correct-horse" });
  if (!result.ok || !result.user) throw new Error("fixture user failed");
  return result.user;
}

describe("password storage", () => {
  it("never stores the password itself", () => {
    const user = makeUser();
    expect(JSON.stringify(user)).not.toContain("correct-horse");
    expect(user.passwordHash).not.toBe("correct-horse");
    expect(user.passwordSalt.length).toBeGreaterThan(0);
  });

  it("salts, so two accounts with the same password get different hashes", () => {
    const a = hashPassword("same-password");
    const b = hashPassword("same-password");
    expect(a.passwordHash).not.toBe(b.passwordHash);
  });

  it("verifies the right password and rejects the wrong one", () => {
    const user = makeUser();
    expect(verifyPassword("correct-horse", user)).toBe(true);
    expect(verifyPassword("wrong-horse", user)).toBe(false);
  });
});

describe("login", () => {
  it("succeeds with the right credentials", () => {
    const user = makeUser();
    const result = UserService.authenticate(user.email, "correct-horse");
    expect(result.ok).toBe(true);
    expect(result.user?.id).toBe(user.id);
  });

  it("fails with the wrong password", () => {
    const user = makeUser();
    expect(UserService.authenticate(user.email, "nope").ok).toBe(false);
  });

  it("gives the same message for an unknown email as for a wrong password", () => {
    const user = makeUser();
    const unknown = UserService.authenticate("nobody@example.com", "whatever");
    const wrongPassword = UserService.authenticate(user.email, "whatever");
    expect(unknown.error).toBe(wrongPassword.error);
  });

  it("refuses a duplicate signup", () => {
    const user = makeUser();
    const again = UserService.create({ email: user.email, name: "Someone Else", password: "another-one" });
    expect(again.ok).toBe(false);
  });

  it("treats email as case-insensitive", () => {
    makeUser("MixedCase@Example.com");
    expect(UserService.authenticate("mixedcase@example.com", "correct-horse").ok).toBe(true);
  });
});

describe("session token", () => {
  it("round-trips a valid token", () => {
    expect(readToken(createToken("user-1"))).toBe("user-1");
  });

  it("rejects a token whose user id has been edited — no becoming another user", () => {
    const token = createToken("user-1");
    const tampered = token.replace("user-1", "user-2");
    expect(readToken(tampered)).toBeNull();
  });

  it("rejects a token whose expiry has been pushed out", () => {
    const [userId, exp, sig] = createToken("user-1").split(".");
    expect(readToken(`${userId}.${Number(exp) + 100000}.${sig}`)).toBeNull();
  });

  it("rejects an expired token", () => {
    expect(readToken(createToken("user-1", Date.now() - 1000))).toBeNull();
  });

  it("rejects malformed or missing tokens", () => {
    expect(readToken(undefined)).toBeNull();
    expect(readToken("garbage")).toBeNull();
    expect(readToken("a.b.c")).toBeNull();
  });
});

describe("application ownership", () => {
  it("resolves an application by account, not by session", () => {
    const user = makeUser();
    const first = MockApplicationService.getOrCreateForUser(user.id, randomUUID());
    // A different browser session, same account — same application back.
    const second = MockApplicationService.getOrCreateForUser(user.id, randomUUID());
    expect(second.id).toBe(first.id);
  });

  it("does not let one account read another account's application", () => {
    const owner = makeUser();
    const other = makeUser();
    const app = MockApplicationService.getOrCreateForUser(owner.id, randomUUID());
    expect(MockApplicationService.isOwnedBy(app, owner.id)).toBe(true);
    expect(MockApplicationService.isOwnedBy(app, other.id)).toBe(false);
    expect(MockApplicationService.isOwnedBy(app, null)).toBe(false);
    // And the other account's own lookup never returns it.
    expect(MockApplicationService.forUser(other.id)?.id).not.toBe(app.id);
  });

  it("keeps an anonymous application out of every account's lookup", () => {
    const user = makeUser();
    const session = randomUUID();
    const anon = MockApplicationService.getOrCreate(session);
    expect(MockApplicationService.forUser(user.id)?.id).not.toBe(anon.id);
  });
});

describe("claiming an anonymous application after login", () => {
  it("attaches the work the citizen did before signing in", () => {
    const session = randomUUID();
    const anon = MockApplicationService.getOrCreate(session);
    MockApplicationService.advanceMilestone(anon.id, "ELIGIBILITY_COMPLETE");
    const user = makeUser();

    const result = MockApplicationService.claimForUser(anon.id, user.id);
    expect(result.ok).toBe(true);
    expect(MockApplicationService.forUser(user.id)?.id).toBe(anon.id);
    expect(MockApplicationService.get(anon.id)?.state).toBe("ELIGIBILITY_COMPLETE");
  });

  it("refuses to claim an application that already belongs to someone", () => {
    const owner = makeUser();
    const thief = makeUser();
    const app = MockApplicationService.getOrCreateForUser(owner.id, randomUUID());
    const result = MockApplicationService.claimForUser(app.id, thief.id);
    expect(result.ok).toBe(false);
    expect(MockApplicationService.get(app.id)?.userId).toBe(owner.id);
  });

  it("refuses to claim when the account already has an application", () => {
    const user = makeUser();
    MockApplicationService.getOrCreateForUser(user.id, randomUUID());
    const anon = MockApplicationService.getOrCreate(randomUUID());
    expect(MockApplicationService.claimForUser(anon.id, user.id).ok).toBe(false);
  });

  it("discards only unowned applications", () => {
    const anon = MockApplicationService.getOrCreate(randomUUID());
    MockApplicationService.discardAnonymous(anon.id);
    expect(MockApplicationService.get(anon.id)).toBeUndefined();

    const user = makeUser();
    const owned = MockApplicationService.getOrCreateForUser(user.id, randomUUID());
    MockApplicationService.discardAnonymous(owned.id);
    expect(MockApplicationService.get(owned.id)).toBeDefined();
  });

  it("survives a 'reopen the browser' — a new session still finds the account's application", () => {
    const user = makeUser();
    const app = MockApplicationService.getOrCreateForUser(user.id, randomUUID());
    MockApplicationService.advanceMilestone(app.id, "DOCUMENTS_READY");

    // Simulate a fresh visit: brand new session id, same account.
    const reopened = MockApplicationService.getOrCreateForUser(user.id, randomUUID());
    expect(reopened.id).toBe(app.id);
    expect(reopened.state).toBe("DOCUMENTS_READY");
    // And it really came from the shared store, not client state.
    expect(getDb().applications.get(app.id)?.state).toBe("DOCUMENTS_READY");
  });
});

describe("advance is not a back door", () => {
  it("refuses to reach submission, payment or issuance through advanceMilestone", () => {
    const user = makeUser();
    const app = MockApplicationService.getOrCreateForUser(user.id, randomUUID());
    for (const target of ["APPLICATION_SUBMITTED", "PAYMENT_COMPLETE", "LICENCE_ISSUED"] as const) {
      expect(MockApplicationService.advanceMilestone(app.id, target).ok).toBe(false);
    }
    expect(MockApplicationService.get(app.id)?.state).toBe("STARTED");
  });
});
