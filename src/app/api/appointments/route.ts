import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { MockAppointmentService } from "@/lib/services/appointmentService";
import { requireAuthenticatedApplication } from "@/lib/currentApplication";

export async function GET(req: NextRequest) {
  const auth = await requireAuthenticatedApplication();
  if (!auth.ok) return auth.response;
  const { application } = auth.resolved;
  const existing = MockAppointmentService.detailsFor(application.id);
  if (existing) {
    return NextResponse.json({ appointment: existing.appointment, slot: existing.slot, slots: [] });
  }
  const rtoId = application.rtoId ?? new URL(req.url).searchParams.get("rtoId") ?? "";
  const slots = rtoId ? MockAppointmentService.slotsForRto(rtoId) : [];
  return NextResponse.json({ appointment: null, slot: null, slots });
}

const bodySchema = z.object({ slotId: z.string().min(1) });

export async function POST(req: NextRequest) {
  const auth = await requireAuthenticatedApplication();
  if (!auth.ok) return auth.response;
  const { application } = auth.resolved;
  const json = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please choose a slot." }, { status: 400 });
  }
  const result = MockAppointmentService.book(application.id, parsed.data.slotId);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }
  return NextResponse.json({ appointment: result.appointment });
}
