// Deterministic renewal rules. No AI, no network call, no guesswork — the
// outcome is a pure function of the licence expiry date and the citizen's
// date of birth, so the same inputs always produce the same answer and the
// server can re-verify anything the client displays.
//
// A note on accuracy (see the Road Safety / content-accuracy principle):
// the exact renewal window, late-fee threshold and re-test threshold vary
// by state and are administered by the RTO, so this module deliberately
// works in broad, widely-published bands and every screen that renders an
// outcome also tells the citizen to confirm with their RTO or Parivahan.
// Nothing here is presented as a legal determination.

import type { RenewalDetails } from "@/types";

export type RenewalOutcome =
  | "NOT_DUE_YET"
  | "IN_WINDOW"
  | "IN_GRACE"
  | "LATE"
  | "RETEST_LIKELY"
  | "FRESH_APPLICATION_REQUIRED";

export interface RenewalAssessment {
  outcome: RenewalOutcome;
  // Whether the citizen can continue in the renewal journey at all. The one
  // blocking outcome redirects them to the new-licence journey instead.
  canProceed: boolean;
  daysToExpiry: number;
  ageAtRenewal: number;
  medicalCertificateLikely: boolean;
  titleKey: string;
  messageKey: string;
  noteKeys: string[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function daysBetween(fromIso: string, toIso: string): number {
  const from = Date.parse(fromIso);
  const to = Date.parse(toIso);
  if (Number.isNaN(from) || Number.isNaN(to)) return NaN;
  return Math.round((to - from) / DAY_MS);
}

export function ageOn(dobIso: string, onIso: string): number {
  const dob = new Date(dobIso);
  const on = new Date(onIso);
  if (Number.isNaN(dob.getTime()) || Number.isNaN(on.getTime())) return NaN;
  let age = on.getFullYear() - dob.getFullYear();
  const monthDiff = on.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && on.getDate() < dob.getDate())) age -= 1;
  return age;
}

export function isValidRenewalInput(details: Partial<RenewalDetails>): boolean {
  return Boolean(
    details.licenceNumber &&
      details.dob &&
      details.expiryDate &&
      details.vehicleType &&
      !Number.isNaN(Date.parse(details.dob)) &&
      !Number.isNaN(Date.parse(details.expiryDate))
  );
}

// Thresholds, in days. Named rather than inlined so the bands are legible
// and adjustable in one place.
const WINDOW_OPENS_BEFORE_EXPIRY = 365;
const GRACE_AFTER_EXPIRY = 30;
const RETEST_AFTER_EXPIRY = 365;
const FRESH_APPLICATION_AFTER_EXPIRY = 365 * 5;
const MEDICAL_CERTIFICATE_AGE = 40;

export function assessRenewal(
  details: Pick<RenewalDetails, "dob" | "expiryDate">,
  nowIso: string = new Date().toISOString()
): RenewalAssessment {
  const daysToExpiry = daysBetween(nowIso, details.expiryDate);
  const ageAtRenewal = ageOn(details.dob, nowIso);
  const medicalCertificateLikely = ageAtRenewal >= MEDICAL_CERTIFICATE_AGE;
  const daysExpired = -daysToExpiry;

  let outcome: RenewalOutcome;
  if (daysToExpiry > WINDOW_OPENS_BEFORE_EXPIRY) outcome = "NOT_DUE_YET";
  else if (daysToExpiry >= 0) outcome = "IN_WINDOW";
  else if (daysExpired <= GRACE_AFTER_EXPIRY) outcome = "IN_GRACE";
  else if (daysExpired <= RETEST_AFTER_EXPIRY) outcome = "LATE";
  else if (daysExpired <= FRESH_APPLICATION_AFTER_EXPIRY) outcome = "RETEST_LIKELY";
  else outcome = "FRESH_APPLICATION_REQUIRED";

  const noteKeys: string[] = [];
  if (medicalCertificateLikely) noteKeys.push("renewal.note.medical");
  noteKeys.push("renewal.note.stateVaries");

  return {
    outcome,
    canProceed: outcome !== "FRESH_APPLICATION_REQUIRED",
    daysToExpiry,
    ageAtRenewal,
    medicalCertificateLikely,
    titleKey: `renewal.outcome.${outcome}.title`,
    messageKey: `renewal.outcome.${outcome}.message`,
    noteKeys,
  };
}
