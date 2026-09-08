import { NextResponse } from "next/server";
import { getDb, persistDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getOrCreateSessionId } from "@/lib/session";
import { MockApplicationService } from "@/lib/services/applicationService";

// Demo reset (Phase 2 item K). Scoped to the caller only: it clears THIS
// citizen's application, payments, appointment and document readiness so a
// reviewer can walk either journey again from a clean slate. It never
// touches other accounts' data, and it never deletes the account itself —
// so the "your application belongs to your account" demo stays intact.
export async function POST() {
  const db = getDb();
  const sessionId = await getOrCreateSessionId();
  const user = await getCurrentUser();

  const application = user
    ? MockApplicationService.forUser(user.id)
    : MockApplicationService.anonymousForSession(sessionId);

  if (application) {
    for (const payment of Array.from(db.payments.values())) {
      if (payment.applicationId === application.id) db.payments.delete(payment.id);
    }
    for (const appointment of Array.from(db.appointments.values())) {
      if (appointment.applicationId !== application.id) continue;
      const slot = db.appointmentSlots.get(appointment.slotId);
      // Release the slot so it's bookable again on the next run-through.
      if (slot) db.appointmentSlots.set(slot.id, { ...slot, booked: false });
      db.appointments.delete(appointment.id);
    }
    db.applications.delete(application.id);
  }

  db.documentReadiness.delete(sessionId);
  db.applicantProfiles.delete(sessionId);
  persistDb();

  return NextResponse.json({ ok: true });
}
