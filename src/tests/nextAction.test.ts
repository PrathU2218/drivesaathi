import { describe, it, expect } from "vitest";
import { resolveNextAction, isAtLeast } from "@/lib/nextAction";
import { APPLICATION_STATE_ORDER } from "@/lib/applicationStates";
import type { Application, ApplicationState } from "@/types";

function makeApplication(overrides: Partial<Application> = {}): Application {
  return {
    id: "DL-DEMO-1",
    sessionId: "s1",
    journeyType: "NEW_LICENSE",
    state: "STARTED",
    documentsReady: [],
    createdAt: "",
    updatedAt: "",
    ...overrides,
  };
}

const COMPLETE_FIELDS: Partial<Application> = {
  personalDetails: { fullName: "Aarav Sharma", dob: "2000-01-01", mobile: "9876500000", address: "X" },
  vehicleType: "car",
  rtoId: "rto-1",
};

describe("resolveNextAction", () => {
  it("returns a distinct title/message/cta/route for every application state", () => {
    const seen = new Set<string>();
    for (const state of APPLICATION_STATE_ORDER) {
      const action = resolveNextAction(makeApplication({ state, ...COMPLETE_FIELDS }));
      expect(action.state).toBe(state);
      expect(action.titleKey).toContain(state);
      expect(action.messageKey).toContain(state);
      expect(action.ctaKey).toContain(state);
      expect(action.route.startsWith("/")).toBe(true);
      seen.add(action.titleKey);
    }
    // Every state gets its own distinct copy, not a shared fallback.
    expect(seen.size).toBe(APPLICATION_STATE_ORDER.length);
  });

  it("routes DOCUMENTS_READY straight to the application form, not back to the checklist", () => {
    // Regression case: the old per-page nextActionRoute() sent this state
    // back to /documents (already done — that's how the state was reached).
    const action = resolveNextAction(makeApplication({ state: "DOCUMENTS_READY" }));
    expect(action.route).toBe("/application");
  });

  it("is not blocked for any state when the required application fields are present", () => {
    for (const state of APPLICATION_STATE_ORDER) {
      const action = resolveNextAction(makeApplication({ state, ...COMPLETE_FIELDS }));
      expect(action.blocked).toBe(false);
      expect(action.reasonKey).toBeUndefined();
    }
  });

  it("blocks submission at APPLICATION_DRAFT when personal details are missing", () => {
    const action = resolveNextAction(makeApplication({ state: "APPLICATION_DRAFT", vehicleType: "car", rtoId: "rto-1" }));
    expect(action.blocked).toBe(true);
    expect(action.reasonKey).toBe("nextAction.blocked.missingInfo");
  });

  it("blocks submission at APPLICATION_DRAFT when vehicle or RTO are missing", () => {
    const missingVehicle = resolveNextAction(
      makeApplication({ state: "APPLICATION_DRAFT", personalDetails: COMPLETE_FIELDS.personalDetails, rtoId: "rto-1" })
    );
    expect(missingVehicle.blocked).toBe(true);

    const missingRto = resolveNextAction(
      makeApplication({ state: "APPLICATION_DRAFT", personalDetails: COMPLETE_FIELDS.personalDetails, vehicleType: "car" })
    );
    expect(missingRto.blocked).toBe(true);
  });

  it("is never blocked at any state other than APPLICATION_DRAFT, even with no data at all", () => {
    const nonDraftStates = APPLICATION_STATE_ORDER.filter((s) => s !== "APPLICATION_DRAFT");
    for (const state of nonDraftStates) {
      const action = resolveNextAction(makeApplication({ state }));
      expect(action.blocked).toBe(false);
    }
  });
});

describe("isAtLeast", () => {
  it("is true when the state is exactly the minimum", () => {
    expect(isAtLeast("PAYMENT_COMPLETE", "PAYMENT_COMPLETE")).toBe(true);
  });

  it("is true when the state is further along than the minimum", () => {
    expect(isAtLeast("LICENCE_ISSUED", "APPLICATION_SUBMITTED")).toBe(true);
  });

  it("is false when the state is earlier than the minimum", () => {
    expect(isAtLeast("STARTED", "DOCUMENTS_READY")).toBe(false);
  });

  it("agrees with every guarded page's threshold for a full walk through every state", () => {
    // Mirrors the five guards this replaced: documents (>= ELIGIBILITY_COMPLETE),
    // application (>= DOCUMENTS_READY), payment (>= APPLICATION_SUBMITTED),
    // appointment (>= PAYMENT_COMPLETE), confirmation (>= APPOINTMENT_BOOKED).
    const thresholds: [string, ApplicationState][] = [
      ["documents", "ELIGIBILITY_COMPLETE"],
      ["application", "DOCUMENTS_READY"],
      ["payment", "APPLICATION_SUBMITTED"],
      ["appointment", "PAYMENT_COMPLETE"],
      ["confirmation", "APPOINTMENT_BOOKED"],
    ];
    for (const [, minimum] of thresholds) {
      const minIdx = APPLICATION_STATE_ORDER.indexOf(minimum);
      for (const state of APPLICATION_STATE_ORDER) {
        const idx = APPLICATION_STATE_ORDER.indexOf(state);
        expect(isAtLeast(state, minimum)).toBe(idx >= minIdx);
      }
    }
  });
});
