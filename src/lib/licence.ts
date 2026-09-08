// Derives the demo licence card from the application that produced it.
// There is no second "licence" object anywhere — the issued application IS
// the licence record, so the two can never drift apart.

import type { Application } from "@/types";

export interface DemoLicence {
  licenceNumber: string;
  holderName: string;
  dob?: string;
  category: string;
  issueDate: string;
  validUntilYear: number;
  // Full indicative expiry date (YYYY-MM-DD), not just the year. Added so a
  // renewal started from this licence can prefill "Valid until" instead of
  // asking the citizen to retype something the system already issued — see
  // MockApplicationService.setJourneyType.
  validUntilDate: string;
  rtoId?: string;
  isRenewal: boolean;
}

export function buildDemoLicence(application: Application): DemoLicence | null {
  if (application.state !== "LICENCE_ISSUED") return null;

  const isRenewal = application.journeyType === "RENEW_LICENSE";
  const issueDate = application.updatedAt.slice(0, 10);
  const [issueYear, issueMonth, issueDay] = issueDate.split("-");
  const validUntilYear = Number(issueYear) + 20;

  return {
    // A renewal keeps the citizen's existing number; a new licence uses the
    // application id, which is already a synthetic DL-DEMO-xxxxx string.
    licenceNumber: isRenewal
      ? (application.renewalDetails?.licenceNumber ?? application.id)
      : application.id,
    holderName: application.personalDetails?.fullName ?? "",
    dob: application.personalDetails?.dob ?? application.renewalDetails?.dob,
    category: application.vehicleType ?? "car",
    issueDate,
    // Indicative only, and labelled as such in the UI — real validity depends
    // on the holder's age and state rules, which this demo does not decide.
    validUntilYear,
    validUntilDate: `${validUntilYear}-${issueMonth}-${issueDay}`,
    rtoId: application.rtoId,
    isRenewal,
  };
}
