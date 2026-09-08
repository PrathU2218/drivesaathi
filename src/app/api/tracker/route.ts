import { NextResponse } from "next/server";
import { requireAuthenticatedApplication } from "@/lib/currentApplication";
import { buildTracker } from "@/lib/tracker";

export async function GET() {
  const auth = await requireAuthenticatedApplication();
  if (!auth.ok) return auth.response;
  const { application } = auth.resolved;
  return NextResponse.json({ application, tracker: buildTracker(application) });
}
