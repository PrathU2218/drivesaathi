// Single server-side resolver for "which application is this request allowed
// to touch". Every API route goes through here instead of trusting anything
// the client sends, which is what enforces §2D: the caller never names an
// application id, so there is no id to tamper with, and an authenticated
// request only ever resolves to an application whose userId matches.

import { NextResponse } from "next/server";
import { getOrCreateSessionId } from "@/lib/session";
import { getCurrentUser } from "@/lib/auth";
import { MockApplicationService } from "@/lib/services/applicationService";
import type { Application, JourneyType, User } from "@/types";

export interface Resolved {
  user: User | null;
  sessionId: string;
  application: Application;
}

export async function resolveApplication(journeyType?: JourneyType): Promise<Resolved> {
  const sessionId = await getOrCreateSessionId();
  const user = await getCurrentUser();
  const application = user
    ? MockApplicationService.getOrCreateForUser(user.id, sessionId, journeyType)
    : MockApplicationService.getOrCreate(sessionId, journeyType);
  return { user, sessionId, application };
}

// For routes that must not serve anonymous callers: applying, renewing,
// paying, booking and tracking. Returns a citizen-language 401 rather than a
// bare status code, so the client can show "Sign in to continue" instead of
// a raw error.
export async function requireAuthenticatedApplication(
  journeyType?: JourneyType
): Promise<{ ok: true; resolved: Resolved } | { ok: false; response: NextResponse }> {
  const sessionId = await getOrCreateSessionId();
  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Sign in to continue with your application.", code: "AUTH_REQUIRED" },
        { status: 401 }
      ),
    };
  }
  const application = MockApplicationService.getOrCreateForUser(user.id, sessionId, journeyType);
  return { ok: true, resolved: { user, sessionId, application } };
}
