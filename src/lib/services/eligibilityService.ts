import type { EligibilityCheck, VehicleType } from "@/types";
import { MINIMUM_AGE } from "@/lib/eligibilityRules";

interface EligibilityInput {
  vehicleType: VehicleType;
  age: number;
  state: string;
}

const SUPPORTED_STATES = new Set([
  "Maharashtra",
  "Gujarat",
  "Karnataka",
  "Delhi",
  "Bihar",
  "Tamil Nadu",
  "Uttar Pradesh",
]);

// MockEligibilityService
// Deliberately simple, transparent rules for a demo. Real eligibility rules
// (gearless vs geared two-wheelers below 18, guardian consent, etc.) vary and
// should always be verified against current official requirements — this
// service says so explicitly rather than posing as authoritative.
export const MockEligibilityService = {
  check(input: EligibilityInput): EligibilityCheck {
    const minAge = MINIMUM_AGE[input.vehicleType];
    const ageOk = input.age >= minAge;
    const vehicleOk = true; // all three options are supported in this demo scope
    const locationOk = SUPPORTED_STATES.has(input.state);

    const reasons: EligibilityCheck["reasons"] = [
      {
        label: "eligibility.reason.age",
        met: ageOk,
        detail: ageOk
          ? `eligibility.reason.age.met`
          : `eligibility.reason.age.unmet`,
      },
      {
        label: "eligibility.reason.vehicle",
        met: vehicleOk,
        detail: "eligibility.reason.vehicle.met",
      },
      {
        label: "eligibility.reason.location",
        met: locationOk,
        detail: locationOk
          ? "eligibility.reason.location.met"
          : "eligibility.reason.location.unmet",
      },
    ];

    return {
      isEligible: ageOk && vehicleOk && locationOk,
      reasons,
      guidanceNote: "eligibility.guidanceNote",
    };
  },

  minAgeFor(vehicleType: VehicleType): number {
    return MINIMUM_AGE[vehicleType];
  },
};
