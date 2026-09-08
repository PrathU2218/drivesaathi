import { getDb, persistDb } from "@/lib/db";
import { MockApplicationService } from "@/lib/services/applicationService";
import type { Appointment, AppointmentSlot } from "@/types";

// MockAppointmentService — synthetic slots per RTO, with duplicate-booking
// prevention within the mock system.
export const MockAppointmentService = {
  slotsForRto(rtoId: string): AppointmentSlot[] {
    const db = getDb();
    return Array.from(db.appointmentSlots.values())
      .filter((s) => s.rtoId === rtoId && !s.booked)
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  },

  book(applicationId: string, slotId: string): { ok: boolean; appointment?: Appointment; error?: string } {
    const db = getDb();
    const application = db.applications.get(applicationId);
    if (!application) return { ok: false, error: "Application not found." };
    if (application.state !== "PAYMENT_COMPLETE" && application.state !== "APPOINTMENT_BOOKED") {
      return { ok: false, error: "Complete the demo payment before booking an appointment." };
    }

    const alreadyBooked = Array.from(db.appointments.values()).find(
      (a) => a.applicationId === applicationId
    );
    if (alreadyBooked) {
      return { ok: false, error: "An appointment is already booked for this application." };
    }

    const slot = db.appointmentSlots.get(slotId);
    if (!slot || slot.booked) {
      return { ok: false, error: "That slot is no longer available. Please choose another." };
    }

    slot.booked = true;
    db.appointmentSlots.set(slot.id, slot);

    const appointment: Appointment = {
      id: `appt-${db.appointments.size + 1}`,
      applicationId,
      slotId,
      createdAt: new Date().toISOString(),
    };
    db.appointments.set(appointment.id, appointment);
    persistDb();
    MockApplicationService.transition(applicationId, "APPOINTMENT_BOOKED");
    return { ok: true, appointment };
  },

  detailsFor(applicationId: string): { appointment: Appointment; slot: AppointmentSlot } | undefined {
    const db = getDb();
    const appointment = Array.from(db.appointments.values()).find(
      (a) => a.applicationId === applicationId
    );
    if (!appointment) return undefined;
    const slot = db.appointmentSlots.get(appointment.slotId);
    if (!slot) return undefined;
    return { appointment, slot };
  },
};
