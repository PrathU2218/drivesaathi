import { describe, it, expect } from "vitest";
import { randomUUID } from "crypto";
import { MockApplicationService } from "@/lib/services/applicationService";
import { MockPaymentService } from "@/lib/services/paymentService";
import { MockAppointmentService } from "@/lib/services/appointmentService";
import { buildTracker } from "@/lib/tracker";
import { resolveNextAction } from "@/lib/nextAction";
import { canTransition, stateOrderFor } from "@/lib/applicationStates";
import { assessRenewal, ageOn } from "@/lib/renewalRules";

const NOW = "2026-09-07T00:00:00.000Z";

function daysFromNow(days: number): string {
  return new Date(Date.parse(NOW) + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function freshRenewal() {
  const session = randomUUID();
  return MockApplicationService.create({ sessionId: session, userId: `u-${session}`, journeyType: "RENEW_LICENSE" });
}

function readyRenewal() {
  const app = freshRenewal();
  MockApplicationService.saveDraft(app.id, {
    personalDetails: { fullName: "Meera Iyer", dob: "1980-04-02", mobile: "9876500000", address: "Pune" },
    renewalDetails: {
      licenceNumber: "MH12 20050001234",
      dob: "1980-04-02",
      expiryDate: daysFromNow(20),
      vehicleType: "car",
    },
    rtoId: "rto-1",
  });
  return app.id;
}

describe("renewal state machine", () => {
  it("uses a shorter state order than a new licence — no learner's or driving test", () => {
    const renewal = stateOrderFor("RENEW_LICENSE");
    expect(renewal).not.toContain("TEST_PENDING");
    expect(renewal).not.toContain("TEST_COMPLETED");
    expect(stateOrderFor("NEW_LICENSE")).toContain("TEST_PENDING");
  });

  it("refuses to move a renewal into a state that isn't part of its journey", () => {
    expect(canTransition("APPOINTMENT_BOOKED", "TEST_PENDING", "RENEW_LICENSE")).toBe(false);
    expect(canTransition("APPOINTMENT_BOOKED", "TEST_PENDING", "NEW_LICENSE")).toBe(true);
  });

  it("goes straight from a booked appointment to licence issued", () => {
    expect(canTransition("APPOINTMENT_BOOKED", "LICENCE_ISSUED", "RENEW_LICENSE")).toBe(true);
  });

  it("rejects a test transition on an actual renewal application", () => {
    const id = readyRenewal();
    MockApplicationService.advanceMilestone(id, "APPLICATION_DRAFT");
    MockApplicationService.submit(id);
    MockPaymentService.pay(id);
    const slot = MockAppointmentService.slotsForRto("rto-1")[0];
    MockAppointmentService.book(id, slot.id);
    expect(MockApplicationService.get(id)?.state).toBe("APPOINTMENT_BOOKED");

    const result = MockApplicationService.transition(id, "TEST_PENDING");
    expect(result.ok).toBe(false);
  });
});

describe("renewal data validation", () => {
  it("blocks submission until the renewal-specific details are present", () => {
    const app = freshRenewal();
    MockApplicationService.saveDraft(app.id, {
      personalDetails: { fullName: "Meera Iyer", dob: "1980-04-02", mobile: "9876500000", address: "Pune" },
      rtoId: "rto-1",
    });
    expect(MockApplicationService.missingFields(MockApplicationService.get(app.id)!)).toContain("renewalDetails");
    MockApplicationService.advanceMilestone(app.id, "APPLICATION_DRAFT");
    expect(MockApplicationService.submit(app.id).ok).toBe(false);
  });

  it("refuses to submit a licence that has been expired too long to renew", () => {
    const app = freshRenewal();
    MockApplicationService.saveDraft(app.id, {
      personalDetails: { fullName: "Meera Iyer", dob: "1980-04-02", mobile: "9876500000", address: "Pune" },
      renewalDetails: {
        licenceNumber: "MH12 19990001234",
        dob: "1980-04-02",
        expiryDate: daysFromNow(-365 * 7),
        vehicleType: "car",
      },
      rtoId: "rto-1",
    });
    MockApplicationService.advanceMilestone(app.id, "APPLICATION_DRAFT");
    const result = MockApplicationService.submit(app.id);
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/expired too long/i);
  });
});

describe("assessRenewal", () => {
  it("classifies each band from the expiry date alone", () => {
    const dob = "1990-01-01";
    expect(assessRenewal({ dob, expiryDate: daysFromNow(500) }, NOW).outcome).toBe("NOT_DUE_YET");
    expect(assessRenewal({ dob, expiryDate: daysFromNow(20) }, NOW).outcome).toBe("IN_WINDOW");
    expect(assessRenewal({ dob, expiryDate: daysFromNow(-10) }, NOW).outcome).toBe("IN_GRACE");
    expect(assessRenewal({ dob, expiryDate: daysFromNow(-200) }, NOW).outcome).toBe("LATE");
    expect(assessRenewal({ dob, expiryDate: daysFromNow(-500) }, NOW).outcome).toBe("RETEST_LIKELY");
    expect(assessRenewal({ dob, expiryDate: daysFromNow(-365 * 6) }, NOW).outcome).toBe("FRESH_APPLICATION_REQUIRED");
  });

  it("only blocks the journey for the long-expired case", () => {
    const dob = "1990-01-01";
    expect(assessRenewal({ dob, expiryDate: daysFromNow(-500) }, NOW).canProceed).toBe(true);
    expect(assessRenewal({ dob, expiryDate: daysFromNow(-365 * 6) }, NOW).canProceed).toBe(false);
  });

  it("flags a likely medical certificate from age 40 onward, and not before", () => {
    expect(assessRenewal({ dob: "1970-01-01", expiryDate: daysFromNow(10) }, NOW).medicalCertificateLikely).toBe(true);
    expect(assessRenewal({ dob: "2000-01-01", expiryDate: daysFromNow(10) }, NOW).medicalCertificateLikely).toBe(false);
  });

  it("computes age without rounding a birthday that hasn't happened yet", () => {
    expect(ageOn("1986-12-31", NOW)).toBe(39);
    expect(ageOn("1986-01-01", NOW)).toBe(40);
  });

  it("always tells the citizen that rules vary by state", () => {
    expect(assessRenewal({ dob: "1990-01-01", expiryDate: daysFromNow(10) }, NOW).noteKeys).toContain(
      "renewal.note.stateVaries"
    );
  });
});

describe("renewal tracker and next action", () => {
  it("builds a tracker with no test milestones", () => {
    const id = readyRenewal();
    const tracker = buildTracker(MockApplicationService.get(id)!);
    expect(tracker.journeyType).toBe("RENEW_LICENSE");
    expect(tracker.stages.map((s) => s.state)).not.toContain("TEST_PENDING");
    expect(tracker.stages.map((s) => s.state)).toContain("LICENCE_ISSUED");
  });

  it("resolves renewal-specific next actions, not the new-licence copy", () => {
    const app = freshRenewal();
    const action = resolveNextAction(MockApplicationService.get(app.id)!);
    expect(action.route).toBe("/journey/renewal");
    expect(action.titleKey).toBe("nextAction.renew.STARTED.title");
  });

  it("does not block the next action once every renewal field is present", () => {
    const id = readyRenewal();
    MockApplicationService.advanceMilestone(id, "APPLICATION_DRAFT");
    expect(resolveNextAction(MockApplicationService.get(id)!).blocked).toBe(false);
  });

  it("blocks the draft next action while renewal details are missing", () => {
    const app = freshRenewal();
    MockApplicationService.saveDraft(app.id, {
      personalDetails: { fullName: "Meera Iyer", dob: "1980-04-02", mobile: "9", address: "Pune" },
      rtoId: "rto-1",
    });
    MockApplicationService.advanceMilestone(app.id, "APPLICATION_DRAFT");
    expect(resolveNextAction(MockApplicationService.get(app.id)!).blocked).toBe(true);
  });
});

describe("switching between journeys", () => {
  it("allows a change before real progress is made", () => {
    const app = freshRenewal();
    expect(MockApplicationService.setJourneyType(app.id, "NEW_LICENSE").ok).toBe(true);
    expect(MockApplicationService.get(app.id)?.journeyType).toBe("NEW_LICENSE");
  });

  it("refuses to switch a journey that is already underway", () => {
    const id = readyRenewal();
    MockApplicationService.advanceMilestone(id, "APPLICATION_DRAFT");
    const result = MockApplicationService.setJourneyType(id, "NEW_LICENSE");
    expect(result.ok).toBe(false);
    expect(MockApplicationService.get(id)?.journeyType).toBe("RENEW_LICENSE");
  });
});
