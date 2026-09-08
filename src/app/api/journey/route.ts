import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ProfileService } from "@/lib/services/profileService";
import { getOrCreateSessionId } from "@/lib/session";

const patchSchema = z.object({
  vehicleType: z.enum(["motorcycle", "car", "both"]).optional(),
  state: z.string().optional(),
  district: z.string().optional(),
  rtoId: z.string().optional(),
  age: z.number().int().min(1).max(120).optional(),
});

export async function GET() {
  const sessionId = await getOrCreateSessionId();
  const profile = ProfileService.get(sessionId);
  return NextResponse.json({ profile: profile ?? null });
}

export async function PATCH(req: NextRequest) {
  const sessionId = await getOrCreateSessionId();
  const json = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid journey update." }, { status: 400 });
  }
  const profile = ProfileService.upsert(sessionId, parsed.data);
  return NextResponse.json({ profile });
}
