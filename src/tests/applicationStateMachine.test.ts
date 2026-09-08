import { describe, it, expect } from "vitest";
import { canTransition, APPLICATION_STATE_ORDER } from "@/lib/db";

describe("canTransition (application state machine)", () => {
  it("allows moving forward exactly one step", () => {
    expect(canTransition("STARTED", "PROFILE_COMPLETE")).toBe(true);
    expect(canTransition("APPLICATION_SUBMITTED", "PAYMENT_COMPLETE")).toBe(true);
  });

  it("allows re-saving the same state", () => {
    expect(canTransition("APPLICATION_DRAFT", "APPLICATION_DRAFT")).toBe(true);
  });

  it("rejects skipping ahead more than one step", () => {
    // Cannot book an appointment before submission — spec section 39 example.
    expect(canTransition("STARTED", "APPOINTMENT_BOOKED")).toBe(false);
    expect(canTransition("DOCUMENTS_READY", "PAYMENT_COMPLETE")).toBe(false);
  });

  it("rejects moving backward", () => {
    expect(canTransition("PAYMENT_COMPLETE", "APPLICATION_SUBMITTED")).toBe(false);
    expect(canTransition("LICENCE_ISSUED", "STARTED")).toBe(false);
  });

  it("covers every state in the documented order with no gaps", () => {
    expect(APPLICATION_STATE_ORDER).toEqual([
      "STARTED",
      "PROFILE_COMPLETE",
      "ELIGIBILITY_COMPLETE",
      "DOCUMENTS_READY",
      "APPLICATION_DRAFT",
      "APPLICATION_SUBMITTED",
      "PAYMENT_COMPLETE",
      "APPOINTMENT_BOOKED",
      "TEST_PENDING",
      "TEST_COMPLETED",
      "LICENCE_ISSUED",
    ]);
  });
});
