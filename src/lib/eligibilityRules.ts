// Deterministic age / date-of-birth rules, shared by the client screens and
// the server so the two can never disagree.
//
// Why this file exists: the app had TWO independent age sources — a number
// typed during onboarding (which eligibility checked) and personalDetails.dob
// (which was validated only as a non-empty string, and never cross-checked).
// A DOB of 2012 therefore sailed through. DOB is now the authority wherever
// it is present, and the check runs again server-side at submit.

import type { VehicleType } from "@/types";

// Explicit per category rather than a blanket 18, so the rule is visible and
// changeable. Note: the Motor Vehicles Act allows 16 only for gearless
// vehicles under 50cc. This demo's "motorcycle" option covers geared
// motorcycles too, so 16 would be wrong for it — a separate gearless
// category would be needed to model that case honestly.
export const MINIMUM_AGE: Record<VehicleType, number> = {
  motorcycle: 18,
  car: 18,
  both: 18,
};

export const MAXIMUM_PLAUSIBLE_AGE = 110;

export type DobProblem = "malformed" | "future" | "implausible" | "underage";

export interface DobCheck {
  ok: boolean;
  age: number | null;
  problem?: DobProblem;
  minimumAge: number;
  // Citizen-facing i18n key. Never an implementation detail.
  messageKey?: string;
}

// Correct calendar age: a birthday that hasn't happened yet this year does
// not count, so 31 Dec 2007 is 18 on 1 Jan 2026 only after their birthday.
function isRealCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (!match) return !Number.isNaN(Date.parse(value));
  const [, y, m, d] = match.map(Number) as unknown as [string, number, number, number];
  if (m < 1 || m > 12 || d < 1) return false;
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return d <= daysInMonth;
}

export function ageFromDob(dob: string, nowIso: string = new Date().toISOString()): number | null {
  const born = new Date(dob);
  const now = new Date(nowIso);
  if (Number.isNaN(born.getTime()) || Number.isNaN(now.getTime())) return null;
  let age = now.getFullYear() - born.getFullYear();
  const monthDiff = now.getMonth() - born.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < born.getDate())) age -= 1;
  return age;
}

export function checkDob(
  dob: string | undefined,
  vehicleType: VehicleType | undefined,
  nowIso: string = new Date().toISOString()
): DobCheck {
  const minimumAge = MINIMUM_AGE[vehicleType ?? "car"];

  // Date.parse rolls impossible dates over (2026-02-30 becomes 2 March), so
  // an ISO date is checked component-by-component before anything else.
  if (!dob || !isRealCalendarDate(dob)) {
    return { ok: false, age: null, problem: "malformed", minimumAge, messageKey: "eligibility.dob.malformed" };
  }
  if (Date.parse(dob) > Date.parse(nowIso)) {
    return { ok: false, age: null, problem: "future", minimumAge, messageKey: "eligibility.dob.future" };
  }

  const age = ageFromDob(dob, nowIso);
  if (age === null || age > MAXIMUM_PLAUSIBLE_AGE) {
    return { ok: false, age, problem: "implausible", minimumAge, messageKey: "eligibility.dob.implausible" };
  }
  if (age < minimumAge) {
    return { ok: false, age, problem: "underage", minimumAge, messageKey: "eligibility.dob.underage" };
  }
  return { ok: true, age, minimumAge };
}
