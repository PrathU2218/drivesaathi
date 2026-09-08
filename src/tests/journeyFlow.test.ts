import { describe, it, expect, beforeEach } from "vitest";
import { randomUUID } from "crypto";
import { MockApplicationService } from "@/lib/services/applicationService";
import { MockPaymentService } from "@/lib/services/paymentService";
import { MockAppointmentService } from "@/lib/services/appointmentService";
import { buildTracker } from "@/lib/tracker";
import { getDb } from "@/lib/db";

// Integration coverage for the full citizen journey described in spec
// section 45 ("Demo Experience") and the state-machine guards in section 39.

function freshApplicationId(): string {
  const session = randomUUID();
  return MockApplicationService.getOrCreate(session).id;
}

describe("Create → submit → pay → book journey", () => {
  it("keeps personal details when a later licence-only draft update omits them", () => {
    const id = freshApplicationId();
    const personalDetails = {
      fullName: "Aarav Sharma",
      dob: "2001-07-12",
      mobile: "9876500000",
      address: "Mumbai, Maharashtra",
    };

    MockApplicationService.saveDraft(id, { personalDetails });
    // The route used to pass omitted request fields as explicit undefined
    // values. The service must treat this as a partial update, not an erase.
    MockApplicationService.saveDraft(id, {
      personalDetails: undefined,
      vehicleType: "motorcycle",
      rtoId: "rto-2",
    });

    expect(MockApplicationService.get(id)).toMatchObject({
      personalDetails,
      vehicleType: "motorcycle",
      rtoId: "rto-2",
    });
  });

  it("blocks submission until personal details, vehicle, and RTO are set", () => {
    const id = freshApplicationId();
    const result = MockApplicationService.submit(id);
    expect(result.ok).toBe(false);
  });

  it("walks a complete application from draft to a booked appointment", () => {
    const id = freshApplicationId();

    // Progress the profile/eligibility/document stages, as the journey
    // screens do via /api/applications { action: "advance" }.
    MockApplicationService.transition(id, "PROFILE_COMPLETE");
    MockApplicationService.transition(id, "ELIGIBILITY_COMPLETE");
    MockApplicationService.transition(id, "DOCUMENTS_READY");
    MockApplicationService.transition(id, "APPLICATION_DRAFT");

    MockApplicationService.saveDraft(id, {
      personalDetails: {
        fullName: "Aarav Sharma",
        dob: "2005-07-15",
        mobile: "9876500000",
        address: "Demo Road, Pune",
      },
      vehicleType: "motorcycle",
      rtoId: "rto-1",
    });

    const submitResult = MockApplicationService.submit(id);
    expect(submitResult.ok).toBe(true);
    expect(submitResult.application?.state).toBe("APPLICATION_SUBMITTED");

    const paymentResult = MockPaymentService.pay(id);
    expect(paymentResult.ok).toBe(true);
    expect(paymentResult.payment?.status).toBe("success");
    expect(MockApplicationService.get(id)?.state).toBe("PAYMENT_COMPLETE");

    const slots = MockAppointmentService.slotsForRto("rto-1");
    expect(slots.length).toBeGreaterThan(0);

    const bookingResult = MockAppointmentService.book(id, slots[0].id);
    expect(bookingResult.ok).toBe(true);
    expect(MockApplicationService.get(id)?.state).toBe("APPOINTMENT_BOOKED");

    const tracker = buildTracker(MockApplicationService.get(id)!);
    const appointmentStage = tracker.stages.find((s) => s.state === "APPOINTMENT_BOOKED");
    expect(appointmentStage?.status).toBe("current");
    expect(tracker.nextAction.messageKey).toBe("nextAction.APPOINTMENT_BOOKED.message");
  });

  it("refuses to book an appointment before payment is complete", () => {
    const id = freshApplicationId();
    const db = getDb();
    const anySlot = Array.from(db.appointmentSlots.values())[0];
    const result = MockAppointmentService.book(id, anySlot.id);
    expect(result.ok).toBe(false);
  });

  it("refuses a second appointment for an application that already has one", () => {
    const id = freshApplicationId();
    MockApplicationService.transition(id, "PROFILE_COMPLETE");
    MockApplicationService.transition(id, "ELIGIBILITY_COMPLETE");
    MockApplicationService.transition(id, "DOCUMENTS_READY");
    MockApplicationService.transition(id, "APPLICATION_DRAFT");
    MockApplicationService.saveDraft(id, {
      personalDetails: { fullName: "A", dob: "2000-01-01", mobile: "9999999999", address: "X" },
      vehicleType: "car",
      rtoId: "rto-2",
    });
    MockApplicationService.submit(id);
    MockPaymentService.pay(id);

    const slots = MockAppointmentService.slotsForRto("rto-2");
    const first = MockAppointmentService.book(id, slots[0].id);
    expect(first.ok).toBe(true);

    const second = MockAppointmentService.book(id, slots[1].id);
    expect(second.ok).toBe(false);
  });

  it("refuses to book a slot that's already taken by another application", () => {
    const idA = freshApplicationId();
    const idB = freshApplicationId();
    for (const id of [idA, idB]) {
      MockApplicationService.transition(id, "PROFILE_COMPLETE");
      MockApplicationService.transition(id, "ELIGIBILITY_COMPLETE");
      MockApplicationService.transition(id, "DOCUMENTS_READY");
      MockApplicationService.transition(id, "APPLICATION_DRAFT");
      MockApplicationService.saveDraft(id, {
        personalDetails: { fullName: "A", dob: "2000-01-01", mobile: "9999999999", address: "X" },
        vehicleType: "car",
        rtoId: "rto-3",
      });
      MockApplicationService.submit(id);
      MockPaymentService.pay(id);
    }

    const slots = MockAppointmentService.slotsForRto("rto-3");
    const targetSlot = slots[0].id;

    const bookingA = MockAppointmentService.book(idA, targetSlot);
    expect(bookingA.ok).toBe(true);

    const bookingB = MockAppointmentService.book(idB, targetSlot);
    expect(bookingB.ok).toBe(false);
  });
});

describe("ensureAtLeast (idempotent re-entry into onboarding)", () => {
  it("is a no-op when the application has already progressed past the target milestone", () => {
    const id = freshApplicationId();
    MockApplicationService.transition(id, "PROFILE_COMPLETE");
    MockApplicationService.transition(id, "ELIGIBILITY_COMPLETE");
    MockApplicationService.transition(id, "DOCUMENTS_READY");
    MockApplicationService.transition(id, "APPLICATION_DRAFT");

    // Reproduces the reported bug: redoing the onboarding wizard (vehicle →
    // location → age) after the application already reached APPLICATION_DRAFT
    // used to throw "Cannot move from APPLICATION_DRAFT to PROFILE_COMPLETE".
    const result = MockApplicationService.ensureAtLeast(id, "PROFILE_COMPLETE");
    expect(result.ok).toBe(true);
    expect(result.application?.state).toBe("APPLICATION_DRAFT");
  });

  it("still advances normally when the target is the next step", () => {
    const id = freshApplicationId();
    const result = MockApplicationService.ensureAtLeast(id, "PROFILE_COMPLETE");
    expect(result.ok).toBe(true);
    expect(result.application?.state).toBe("PROFILE_COMPLETE");
  });

  it("still rejects a genuine skip-ahead", () => {
    const id = freshApplicationId();
    const result = MockApplicationService.ensureAtLeast(id, "DOCUMENTS_READY");
    expect(result.ok).toBe(false);
  });
});

describe("Tracker next-action messaging", () => {
  let id: string;

  beforeEach(() => {
    id = freshApplicationId();
  });

  it("tells a freshly-submitted applicant to pay next", () => {
    MockApplicationService.transition(id, "PROFILE_COMPLETE");
    MockApplicationService.transition(id, "ELIGIBILITY_COMPLETE");
    MockApplicationService.transition(id, "DOCUMENTS_READY");
    MockApplicationService.transition(id, "APPLICATION_DRAFT");
    MockApplicationService.saveDraft(id, {
      personalDetails: { fullName: "A", dob: "2000-01-01", mobile: "9999999999", address: "X" },
      vehicleType: "car",
      rtoId: "rto-1",
    });
    MockApplicationService.submit(id);
    const tracker = buildTracker(MockApplicationService.get(id)!);
    expect(tracker.nextAction.messageKey).toBe("nextAction.APPLICATION_SUBMITTED.message");
  });
});
