import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { MockApplicationService } from "@/lib/services/applicationService";
import { buildDemoLicence } from "@/lib/licence";
import { getDb } from "@/lib/db";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to view your licence.", code: "AUTH_REQUIRED" }, { status: 401 });
  }
  // Ownership: resolved from the signed session, never from a client id.
  const issued = MockApplicationService.latestLicenceFor(user.id);
  if (!issued) return NextResponse.json({ licence: null });

  const licence = buildDemoLicence(issued);
  const rto = issued.rtoId ? getDb().rtos.find((r) => r.id === issued.rtoId) : undefined;
  return NextResponse.json({ licence, rtoName: rto?.name ?? null });
}
