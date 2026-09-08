import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { MockEligibilityService } from "@/lib/services/eligibilityService";
import { ProfileService } from "@/lib/services/profileService";
import { getOrCreateSessionId } from "@/lib/session";

const bodySchema = z.object({
  vehicleType: z.enum(["motorcycle", "car", "both"]),
  age: z.number().int().min(1).max(120),
  state: z.string().min(1),
});

export async function POST(req: NextRequest) {
  const sessionId = await getOrCreateSessionId();
  const json = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "We couldn't read that. Please check the values and try again." },
      { status: 400 }
    );
  }

  const result = MockEligibilityService.check(parsed.data);
  ProfileService.upsert(sessionId, {
    vehicleType: parsed.data.vehicleType,
    age: parsed.data.age,
    state: parsed.data.state,
  });

  return NextResponse.json({ result });
}
