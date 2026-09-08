import { getDb, persistDb } from "@/lib/db";
import type { ApplicantProfile, VehicleType } from "@/types";

function nowIso() {
  return new Date().toISOString();
}

// Backs /api/journey — the applicant_profiles table equivalent.
export const ProfileService = {
  get(sessionId: string): ApplicantProfile | undefined {
    return getDb().applicantProfiles.get(sessionId);
  },

  upsert(
    sessionId: string,
    fields: Partial<Pick<ApplicantProfile, "vehicleType" | "state" | "district" | "rtoId" | "age">>
  ): ApplicantProfile {
    const db = getDb();
    const existing = db.applicantProfiles.get(sessionId);
    const profile: ApplicantProfile = existing
      ? { ...existing, ...fields, updatedAt: nowIso() }
      : {
          sessionId,
          ...fields,
          createdAt: nowIso(),
          updatedAt: nowIso(),
        };
    db.applicantProfiles.set(sessionId, profile);
    persistDb();
    return profile;
  },
};

export type { VehicleType };
