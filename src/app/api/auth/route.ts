import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { UserService } from "@/lib/services/userService";
import { MockApplicationService } from "@/lib/services/applicationService";
import { clearAuthCookie, getCurrentUser, publicUser, setAuthCookie } from "@/lib/auth";
import { getOrCreateSessionId } from "@/lib/session";

// A claim is only offered when the citizen actually has something to lose:
// an anonymous application that has progressed past STARTED, and an account
// that doesn't already have one. Anything else and there is nothing to ask
// about, so we don't interrupt them.
async function pendingClaim(userId: string) {
  const sessionId = await getOrCreateSessionId();
  if (MockApplicationService.forUser(userId)) return null;
  const anon = MockApplicationService.anonymousForSession(sessionId);
  if (!anon || anon.state === "STARTED") return null;
  return { applicationId: anon.id, journeyType: anon.journeyType, state: anon.state };
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ user: null, pendingClaim: null });
  return NextResponse.json({ user: publicUser(user), pendingClaim: await pendingClaim(user.id) });
}

const signupSchema = z.object({
  action: z.literal("signup"),
  name: z.string().min(1, "Please enter your name."),
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters for your password."),
});

const loginSchema = z.object({
  action: z.literal("login"),
  email: z.string().min(1),
  password: z.string().min(1),
});

const claimSchema = z.object({
  action: z.literal("claim"),
  decision: z.enum(["claim", "discard"]),
});

export async function POST(req: NextRequest) {
  const json = await req.json().catch(() => null);
  const action = json && typeof json === "object" ? (json as Record<string, unknown>).action : undefined;

  if (action === "logout") {
    await clearAuthCookie();
    return NextResponse.json({ user: null });
  }

  if (action === "signup") {
    const parsed = signupSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Please check the details and try again." }, { status: 400 });
    }
    const result = UserService.create(parsed.data);
    if (!result.ok || !result.user) {
      return NextResponse.json({ error: result.error }, { status: 409 });
    }
    await setAuthCookie(result.user.id);
    return NextResponse.json({
      user: publicUser(result.user),
      pendingClaim: await pendingClaim(result.user.id),
    });
  }

  if (action === "login") {
    const parsed = loginSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Enter your email and password." }, { status: 400 });
    }
    const result = UserService.authenticate(parsed.data.email, parsed.data.password);
    if (!result.ok || !result.user) {
      return NextResponse.json({ error: result.error }, { status: 401 });
    }
    await setAuthCookie(result.user.id);
    return NextResponse.json({
      user: publicUser(result.user),
      pendingClaim: await pendingClaim(result.user.id),
    });
  }

  if (action === "claim") {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Sign in to continue.", code: "AUTH_REQUIRED" }, { status: 401 });
    }
    const parsed = claimSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Unrecognized request." }, { status: 400 });
    }
    const claim = await pendingClaim(user.id);
    if (!claim) return NextResponse.json({ application: null });

    if (parsed.data.decision === "discard") {
      MockApplicationService.discardAnonymous(claim.applicationId);
      return NextResponse.json({ application: null });
    }
    const result = MockApplicationService.claimForUser(claim.applicationId, user.id);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 409 });
    }
    return NextResponse.json({ application: result.application });
  }

  return NextResponse.json({ error: "Unrecognized request." }, { status: 400 });
}
