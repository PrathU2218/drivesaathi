import { describe, it, expect } from "vitest";
import { MockEligibilityService } from "@/lib/services/eligibilityService";

describe("MockEligibilityService", () => {
  it("passes a 19-year-old applying for a car in a supported state", () => {
    const result = MockEligibilityService.check({ vehicleType: "car", age: 19, state: "Gujarat" });
    expect(result.isEligible).toBe(true);
    expect(result.reasons.every((r) => r.met)).toBe(true);
  });

  it("fails a 17-year-old applying for a car (min age 18)", () => {
    const result = MockEligibilityService.check({ vehicleType: "car", age: 17, state: "Gujarat" });
    expect(result.isEligible).toBe(false);
    const ageReason = result.reasons.find((r) => r.label === "eligibility.reason.age");
    expect(ageReason?.met).toBe(false);
  });

  // Changed deliberately. The old rule allowed 16 for "motorcycle", but this
  // demo's motorcycle category explicitly includes GEARED motorcycles, and 16
  // applies only to gearless vehicles under 50cc. The app was telling
  // 16-year-olds they were eligible for a geared bike.
  it("fails a 16-year-old applying for a motorcycle — 16 applies only to gearless under 50cc", () => {
    const result = MockEligibilityService.check({ vehicleType: "motorcycle", age: 16, state: "Gujarat" });
    expect(result.isEligible).toBe(false);
  });

  it("passes an 18-year-old applying for a motorcycle", () => {
    const result = MockEligibilityService.check({ vehicleType: "motorcycle", age: 18, state: "Gujarat" });
    expect(result.isEligible).toBe(true);
  });

  it("fails a 16-year-old applying for a motorcycle in an unsupported state", () => {
    const result = MockEligibilityService.check({ vehicleType: "motorcycle", age: 16, state: "Atlantis" });
    expect(result.isEligible).toBe(false);
    const locationReason = result.reasons.find((r) => r.label === "eligibility.reason.location");
    expect(locationReason?.met).toBe(false);
  });

  it("always returns exactly one age, vehicle, and location reason", () => {
    const result = MockEligibilityService.check({ vehicleType: "both", age: 30, state: "Bihar" });
    expect(result.reasons).toHaveLength(3);
  });

  it("never claims to be a legal authority in its guidance note key", () => {
    const result = MockEligibilityService.check({ vehicleType: "car", age: 25, state: "Delhi" });
    expect(result.guidanceNote).toBe("eligibility.guidanceNote");
  });
});
