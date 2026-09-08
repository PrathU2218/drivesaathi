import { describe, it, expect } from "vitest";
import { randomUUID } from "crypto";
import { MockApplicationService } from "@/lib/services/applicationService";
import { MockPaymentService } from "@/lib/services/paymentService";
import { MockAppointmentService } from "@/lib/services/appointmentService";
import { UserService } from "@/lib/services/userService";
import { isApplicationLocked } from "@/lib/applicationStates";
import { resolveNextAction } from "@/lib/nextAction";
import { buildDemoLicence } from "@/lib/licence";
import { checkDob, ageFromDob, MINIMUM_AGE } from "@/lib/eligibilityRules";
import { MockEligibilityService } from "@/lib/services/eligibilityService";

const NOW = "2026-09-08T00:00:00.000Z";

function user() {
  const r = UserService.create({ email: `${randomUUID()}@example.com`, name: "Demo Citizen", password: "correct-horse" });
  if (!r.ok || !r.user) throw new Error("fixture failed");
  return r.user;
}

function completedApplication() {
  const u = user();
  const app = MockApplicationService.getOrCreateForUser(u.id, randomUUID());
  MockApplicationService.saveDraft(app.id, {
    personalDetails: { fullName: "Aarav Sharma", dob: "1995-05-05", mobile: "9876500000", address: "Pune" },
    vehicleType: "car",
    rtoId: "rto-1",
  });
  MockApplicationService.advanceMilestone(app.id, "APPLICATION_DRAFT");
  MockApplicationService.submit(app.id);
  MockPaymentService.pay(app.id);
  // Demo slots are finite and each fixture consumes one; fall back to the
  // state transition directly once they run out.
  const slot = MockAppointmentService.slotsForRto("rto-1")[0];
  if (slot) MockAppointmentService.book(app.id, slot.id);
  else MockApplicationService.transition(app.id, "APPOINTMENT_BOOKED");
  MockApplicationService.transition(app.id, "TEST_PENDING");
  MockApplicationService.transition(app.id, "TEST_COMPLETED");
  MockApplicationService.transition(app.id, "LICENCE_ISSUED");
  return { user: u, applicationId: app.id };
}

describe("post-submission the application is locked", () => {
  it("reports locked for every state from submission onward, and not before", () => {
    expect(isApplicationLocked("APPLICATION_DRAFT")).toBe(false);
    for (const state of ["APPLICATION_SUBMITTED", "PAYMENT_COMPLETE", "APPOINTMENT_BOOKED", "LICENCE_ISSUED"] as const) {
      expect(isApplicationLocked(state)).toBe(true);
    }
  });

  it("refuses a draft save after submission", () => {
    const u = user();
    const app = MockApplicationService.getOrCreateForUser(u.id, randomUUID());
    MockApplicationService.saveDraft(app.id, {
      personalDetails: { fullName: "Aarav Sharma", dob: "1995-05-05", mobile: "9876500000", address: "Pune" },
      vehicleType: "car",
      rtoId: "rto-1",
    });
    MockApplicationService.advanceMilestone(app.id, "APPLICATION_DRAFT");
    MockApplicationService.submit(app.id);

    expect(MockApplicationService.saveDraft(app.id, { personalDetails: { fullName: "Someone Else" } })).toBeUndefined();
    expect(MockApplicationService.get(app.id)?.personalDetails?.fullName).toBe("Aarav Sharma");
  });

  it("refuses a second submission", () => {
    const { applicationId } = completedApplication();
    expect(MockApplicationService.submit(applicationId).ok).toBe(false);
  });
});

describe("a completed journey is not restarted", () => {
  it("keeps the finished application as the account's current one instead of minting a blank", () => {
    const { user: u, applicationId } = completedApplication();
    const resolved = MockApplicationService.getOrCreateForUser(u.id, randomUUID());
    expect(resolved.id).toBe(applicationId);
    expect(resolved.state).toBe("LICENCE_ISSUED");
  });

  it("starts a renewal application when a service is selected after issuance, leaving the old one intact", () => {
    const { user: u, applicationId } = completedApplication();
    const result = MockApplicationService.setJourneyType(applicationId, "RENEW_LICENSE");
    expect(result.ok).toBe(true);
    expect(result.application?.id).not.toBe(applicationId);
    expect(result.application?.journeyType).toBe("RENEW_LICENSE");
    expect(MockApplicationService.get(applicationId)?.state).toBe("LICENCE_ISSUED");
    expect(MockApplicationService.latestLicenceFor(u.id)?.id).toBe(applicationId);
  });

  it("carries the citizen's known details into the renewal instead of asking again", () => {
    const { applicationId } = completedApplication();
    const renewal = MockApplicationService.setJourneyType(applicationId, "RENEW_LICENSE").application!;
    expect(renewal.personalDetails?.fullName).toBe("Aarav Sharma");
    expect(renewal.renewalDetails?.dob).toBe("1995-05-05");
    expect(renewal.renewalDetails?.licenceNumber).toBe(applicationId);
    expect(renewal.rtoId).toBe("rto-1");
    expect(renewal.renewalDetails?.expiryDate).toBe(
      buildDemoLicence(MockApplicationService.get(applicationId)!)?.validUntilDate
    );
  });

  it("refuses a new-licence application after issuance without minting another record", () => {
    const { user: u, applicationId } = completedApplication();
    const before = MockApplicationService.allForUser(u.id).length;

    expect(MockApplicationService.setJourneyType(applicationId, "NEW_LICENSE")).toMatchObject({
      ok: false,
      code: "ALREADY_LICENSED",
    });
    expect(MockApplicationService.allForUser(u.id)).toHaveLength(before);
    expect(MockApplicationService.getOrCreateForUser(u.id, randomUUID()).id).toBe(applicationId);
  });

  it("survives logout and login — the licence is still there for a new session", () => {
    const { user: u, applicationId } = completedApplication();
    expect(MockApplicationService.latestLicenceFor(u.id)?.id).toBe(applicationId);
    const afterRelogin = MockApplicationService.getOrCreateForUser(u.id, randomUUID());
    expect(afterRelogin.id).toBe(applicationId);
  });
});

describe("tracker actions point somewhere real", () => {
  it("sends a booked appointment to the appointment view, not back to the tracker", () => {
    const action = resolveNextAction({
      id: "x", sessionId: "s", journeyType: "NEW_LICENSE", state: "APPOINTMENT_BOOKED",
      documentsReady: [], createdAt: "", updatedAt: "",
    });
    expect(action.route).toBe("/application/appointment/view");
  });

  it("sends an issued licence to the licence view", () => {
    for (const journeyType of ["NEW_LICENSE", "RENEW_LICENSE"] as const) {
      const action = resolveNextAction({
        id: "x", sessionId: "s", journeyType, state: "LICENCE_ISSUED",
        documentsReady: [], createdAt: "", updatedAt: "",
      });
      expect(action.route).toBe("/licence");
    }
  });

  it("never routes a next action to the page the citizen is already on", () => {
    const states = ["APPOINTMENT_BOOKED", "TEST_PENDING", "TEST_COMPLETED", "LICENCE_ISSUED"] as const;
    for (const state of states) {
      const action = resolveNextAction({
        id: "x", sessionId: "s", journeyType: "NEW_LICENSE", state,
        documentsReady: [], createdAt: "", updatedAt: "",
      });
      expect(action.route).not.toBe("/track");
    }
  });
});

describe("licence view", () => {
  it("derives the licence from the issued application — no second licence object", () => {
    const { applicationId } = completedApplication();
    const licence = buildDemoLicence(MockApplicationService.get(applicationId)!);
    expect(licence?.licenceNumber).toBe(applicationId);
    expect(licence?.holderName).toBe("Aarav Sharma");
    expect(licence?.category).toBe("car");
  });

  it("returns nothing for an application that hasn't been issued", () => {
    const u = user();
    const app = MockApplicationService.getOrCreateForUser(u.id, randomUUID());
    expect(buildDemoLicence(app)).toBeNull();
  });
});

describe("date of birth validation", () => {
  it("rejects a future date of birth", () => {
    expect(checkDob("2030-01-01", "car", NOW).problem).toBe("future");
  });

  it("rejects a malformed or missing date", () => {
    expect(checkDob("not-a-date", "car", NOW).problem).toBe("malformed");
    expect(checkDob(undefined, "car", NOW).problem).toBe("malformed");
    expect(checkDob("2026-02-30", "car", NOW).problem).toBe("malformed");
  });

  it("rejects the 2012 date of birth that used to be accepted", () => {
    const result = checkDob("2012-06-01", "car", NOW);
    expect(result.ok).toBe(false);
    expect(result.problem).toBe("underage");
  });

  it("handles the exact boundary: the day before, the day of, and the day after turning 18", () => {
    // Turning 18 on 2026-09-08.
    expect(checkDob("2008-09-09", "car", NOW).ok).toBe(false); // one day short
    expect(checkDob("2008-09-08", "car", NOW).ok).toBe(true); // exactly 18 today
    expect(checkDob("2008-09-07", "car", NOW).ok).toBe(true); // 18 yesterday
  });

  it("does not round a birthday that hasn't happened yet this year", () => {
    expect(ageFromDob("2008-12-31", NOW)).toBe(17);
    expect(ageFromDob("2008-01-01", NOW)).toBe(18);
  });

  it("rejects an implausible age", () => {
    expect(checkDob("1850-01-01", "car", NOW).problem).toBe("implausible");
  });

  it("applies the minimum age per category, explicitly", () => {
    // Every category this demo offers includes geared vehicles, so 16 —
    // which applies only to gearless under 50cc — must not be used.
    for (const category of ["motorcycle", "car", "both"] as const) {
      expect(MINIMUM_AGE[category]).toBe(18);
      expect(MockEligibilityService.minAgeFor(category)).toBe(18);
      expect(checkDob("2011-01-01", category, NOW).ok).toBe(false);
    }
  });

  it("blocks submission server-side when the date of birth is underage", () => {
    const u = user();
    const app = MockApplicationService.getOrCreateForUser(u.id, randomUUID());
    MockApplicationService.saveDraft(app.id, {
      personalDetails: { fullName: "Young Person", dob: "2012-06-01", mobile: "9876500000", address: "Pune" },
      vehicleType: "car",
      rtoId: "rto-1",
    });
    MockApplicationService.advanceMilestone(app.id, "APPLICATION_DRAFT");
    const result = MockApplicationService.submit(app.id);
    expect(result.ok).toBe(false);
    expect(MockApplicationService.get(app.id)?.state).toBe("APPLICATION_DRAFT");
  });
});
