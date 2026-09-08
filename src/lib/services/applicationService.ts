import { getDb, persistDb } from "@/lib/db";
import {
  canTransition,
  isApplicationLocked,
  isStateInJourney,
  stateIndex,
  stateOrderFor,
} from "@/lib/applicationStates";
import { assessRenewal, isValidRenewalInput } from "@/lib/renewalRules";
import { checkDob } from "@/lib/eligibilityRules";
import { buildDemoLicence } from "@/lib/licence";
import type {
  Application,
  ApplicationState,
  JourneyType,
  PersonalDetails,
  RenewalDetails,
  VehicleType,
} from "@/types";

const PRE_SUBMISSION_MILESTONES: ApplicationState[] = [
  "PROFILE_COMPLETE",
  "ELIGIBILITY_COMPLETE",
  "DOCUMENTS_READY",
  "APPLICATION_DRAFT",
];

function nowIso() {
  return new Date().toISOString();
}

function newApplicationId(journeyType: JourneyType) {
  const n = Math.floor(10000 + Math.random() * 89999);
  return `${journeyType === "RENEW_LICENSE" ? "RN" : "DL"}-DEMO-${n}`;
}

// MockApplicationService — owns the application state machine described in
// the spec. Every transition is checked against canTransition() FOR THE
// APPLICATION'S OWN JOURNEY TYPE, so e.g. a renewal can never be moved
// into TEST_PENDING and an appointment can't be booked before submission.
//
// Ownership: an application is looked up by userId once it belongs to a
// signed-in account, and by sessionId only while it is still anonymous.
// No lookup anywhere takes an application id from the client, which is why
// there is no "read someone else's application by changing the id" surface.
export const MockApplicationService = {
  // An account can hold a COMPLETED journey and an ACTIVE one at the same
  // time — a citizen who has received a licence must still be able to start
  // a renewal. "forUser" therefore means the active application; finished
  // ones are reachable through completedForUser().
  allForUser(userId: string): Application[] {
    return Array.from(getDb().applications.values()).filter((a) => a.userId === userId);
  },

  forUser(userId: string): Application | undefined {
    return this.allForUser(userId).find((a) => a.state !== "LICENCE_ISSUED");
  },

  completedForUser(userId: string): Application[] {
    return this.allForUser(userId)
      .filter((a) => a.state === "LICENCE_ISSUED")
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  // The most recently issued licence, if any. Single source for the licence
  // view and for My Journey — there is no separate licence object.
  latestLicenceFor(userId: string): Application | undefined {
    return this.completedForUser(userId)[0];
  },

  anonymousForSession(sessionId: string): Application | undefined {
    return Array.from(getDb().applications.values()).find(
      (a) => a.sessionId === sessionId && !a.userId
    );
  },

  create(params: { sessionId: string; userId?: string; journeyType: JourneyType }): Application {
    const db = getDb();
    const app: Application = {
      id: newApplicationId(params.journeyType),
      sessionId: params.sessionId,
      userId: params.userId,
      journeyType: params.journeyType,
      state: "STARTED",
      documentsReady: [],
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    db.applications.set(app.id, app);
    persistDb();
    return app;
  },

  // Anonymous exploration path (eligibility check before signing in).
  getOrCreate(sessionId: string, journeyType: JourneyType = "NEW_LICENSE"): Application {
    const existing = this.anonymousForSession(sessionId);
    if (existing) return existing;
    return this.create({ sessionId, journeyType });
  },

  getOrCreateForUser(
    userId: string,
    sessionId: string,
    journeyType: JourneyType = "NEW_LICENSE"
  ): Application {
    const active = this.forUser(userId);
    if (active) return active;
    // No active application, but a completed one exists: return that rather
    // than silently minting a blank new journey. Otherwise the tracker and
    // My Journey would show an empty application to someone who has just
    // finished one. A genuinely new journey is created by setJourneyType
    // when the citizen picks a service.
    const completed = this.latestLicenceFor(userId);
    if (completed) return completed;
    return this.create({ sessionId, userId, journeyType });
  },

  // Attaches an application the citizen built while anonymous to the account
  // they just signed in to — "don't make them restart" (§2E). Refuses if the
  // account already has an application, so claiming can never overwrite work
  // that already belongs to someone.
  claimForUser(applicationId: string, userId: string): { ok: boolean; application?: Application; error?: string } {
    const db = getDb();
    const app = db.applications.get(applicationId);
    if (!app) return { ok: false, error: "That application is no longer available." };
    if (app.userId) return { ok: false, error: "That application already belongs to an account." };
    if (this.forUser(userId)) {
      return { ok: false, error: "Your account already has an application in progress." };
    }
    app.userId = userId;
    app.updatedAt = nowIso();
    db.applications.set(app.id, app);
    persistDb();
    return { ok: true, application: app };
  },

  discardAnonymous(applicationId: string): void {
    const db = getDb();
    const app = db.applications.get(applicationId);
    if (!app || app.userId) return; // never delete an owned application
    db.applications.delete(applicationId);
    persistDb();
  },

  // Server-side ownership check. Every route that mutates an application
  // goes through the resolver in lib/currentApplication.ts, which uses this.
  isOwnedBy(application: Application, userId: string | null): boolean {
    if (application.userId) return application.userId === userId;
    return userId === null;
  },

  // Single definition of "past the point of editing", used by the API, the
  // application screen and the documents screen so all three agree.
  isLocked(app: Application): boolean {
    return isApplicationLocked(app.state, app.journeyType);
  },

  get(applicationId: string): Application | undefined {
    return getDb().applications.get(applicationId);
  },

  // Switching journey is only allowed before any real progress is made, so a
  // half-finished renewal can't silently become a new-licence application.
  setJourneyType(
    applicationId: string,
    journeyType: JourneyType
  ): { ok: boolean; application?: Application; error?: string; code?: string } {
    const db = getDb();
    const app = db.applications.get(applicationId);
    if (!app) return { ok: false, error: "Application not found." };
    // A finished journey is never mutated. Selecting "renew" after a licence
    // has been issued starts a fresh application instead, so the completed
    // one stays intact and viewable. Selecting "get my first licence" is
    // refused outright here — the authoritative check, not just a hidden UI
    // option — since a citizen who already holds a licence renews it, or
    // views it, but never re-applies from scratch (§5, "state remains the
    // source of truth"). The caller (select-service) recognises this error
    // code and routes to the licence view instead of showing it raw.
    if (app.state === "LICENCE_ISSUED") {
      if (journeyType === "NEW_LICENSE") {
        return {
          ok: false,
          error: "You already have a driving licence on this account. You can view it, or renew it, instead of starting a new application.",
          code: "ALREADY_LICENSED",
        };
      }
      const next = this.create({ sessionId: app.sessionId, userId: app.userId, journeyType });
      // Carry forward what the account already knows (§5A: don't make the
      // citizen retype information the system holds). Only stable fields —
      // anything that may have changed stays editable on the form.
      next.personalDetails = app.personalDetails;
      next.rtoId = app.rtoId;
      next.vehicleType = app.vehicleType;
      // The licence being renewed is the one just issued — reuse its own
      // computed details, including validity, instead of asking again.
      const existingLicence = buildDemoLicence(app);
      next.renewalDetails = {
        licenceNumber: existingLicence?.licenceNumber ?? app.renewalDetails?.licenceNumber ?? app.id,
        dob: existingLicence?.dob ?? app.personalDetails?.dob ?? app.renewalDetails?.dob ?? "",
        expiryDate: existingLicence?.validUntilDate ?? "",
        vehicleType: app.vehicleType ?? "car",
      };
      next.updatedAt = nowIso();
      db.applications.set(next.id, next);
      persistDb();
      return { ok: true, application: next };
    }
    if (app.journeyType === journeyType) return { ok: true, application: app };
    if (stateIndex(app.state, app.journeyType) > stateIndex("PROFILE_COMPLETE", app.journeyType)) {
      return {
        ok: false,
        error: "You already have an application in progress. Finish or reset it before starting a different service.",
      };
    }
    app.journeyType = journeyType;
    app.state = "STARTED";
    app.renewalDetails = undefined;
    app.updatedAt = nowIso();
    db.applications.set(app.id, app);
    persistDb();
    return { ok: true, application: app };
  },

  transition(applicationId: string, to: ApplicationState): { ok: boolean; application?: Application; error?: string } {
    const db = getDb();
    const app = db.applications.get(applicationId);
    if (!app) return { ok: false, error: "Application not found." };
    if (!isStateInJourney(to, app.journeyType)) {
      return { ok: false, error: "That step isn't part of this service." };
    }
    if (!canTransition(app.state, to, app.journeyType)) {
      return {
        ok: false,
        error: `Cannot move from ${app.state} to ${to} — steps must be completed in order.`,
      };
    }
    app.state = to;
    app.updatedAt = nowIso();
    db.applications.set(app.id, app);
    persistDb();
    return { ok: true, application: app };
  },

  // Records that an early-lifecycle milestone (profile/eligibility/documents
  // complete) has been reached, WITHOUT erroring if the citizen re-enters an
  // earlier screen (e.g. redoing the onboarding wizard) after the
  // application has already progressed further. transition() stays strict
  // — used for the submit/pay/book steps where skipping ahead really is
  // invalid — this is the lenient counterpart for re-entrant milestones.
  ensureAtLeast(applicationId: string, to: ApplicationState): { ok: boolean; application?: Application; error?: string } {
    const db = getDb();
    const app = db.applications.get(applicationId);
    if (!app) return { ok: false, error: "Application not found." };
    if (!isStateInJourney(to, app.journeyType)) {
      return { ok: false, error: "That step isn't part of this service." };
    }
    const order = stateOrderFor(app.journeyType);
    if (order.indexOf(app.state) >= order.indexOf(to)) {
      // Already at or past this milestone — nothing to do.
      return { ok: true, application: app };
    }
    return this.transition(applicationId, to);
  },

  // Walks the citizen forward through the PRE-SUBMISSION milestones only,
  // one validated hop at a time. This exists because a citizen can legally
  // reach ELIGIBILITY_COMPLETE without passing through the full onboarding
  // wizard (the quick eligibility check does exactly that), which strict
  // single-step ensureAtLeast rightly refuses.
  //
  // It is NOT a general skip-ahead: the caller (/api/applications "advance")
  // only accepts the four pre-submission milestones, and submission,
  // payment and appointment booking keep their own guarded endpoints. So
  // nothing reachable through here can bypass a required-data or ordering
  // check — which is why ensureAtLeast stays strict for everything else.
  advanceMilestone(applicationId: string, to: ApplicationState): { ok: boolean; application?: Application; error?: string } {
    const db = getDb();
    const app = db.applications.get(applicationId);
    if (!app) return { ok: false, error: "Application not found." };
    if (!PRE_SUBMISSION_MILESTONES.includes(to)) {
      return { ok: false, error: "That step can't be reached this way." };
    }
    if (!isStateInJourney(to, app.journeyType)) {
      return { ok: false, error: "That step isn't part of this service." };
    }
    const order = stateOrderFor(app.journeyType);
    const fromIdx = order.indexOf(app.state);
    const toIdx = order.indexOf(to);
    if (fromIdx >= toIdx) return { ok: true, application: app };

    let last: { ok: boolean; application?: Application; error?: string } = { ok: true, application: app };
    for (let i = fromIdx + 1; i <= toIdx; i += 1) {
      last = this.transition(applicationId, order[i]);
      if (!last.ok) return last;
    }
    return last;
  },

  saveDraft(
    applicationId: string,
    fields: {
      personalDetails?: Partial<PersonalDetails>;
      vehicleType?: VehicleType;
      rtoId?: string;
      renewalDetails?: Partial<RenewalDetails>;
    }
  ): Application | undefined {
    const db = getDb();
    const app = db.applications.get(applicationId);
    if (!app) return undefined;
    // Defense in depth: the UI now hides the editor after submission, and
    // the server refuses the write regardless.
    if (this.isLocked(app)) return undefined;

    // A draft save updates only the fields supplied by the caller. The API
    // schema makes each section optional, so assigning the whole `fields`
    // object would let an omitted value (represented as `undefined`) erase a
    // value saved by an earlier step of the wizard.
    if (fields.personalDetails !== undefined) {
      app.personalDetails = {
        ...app.personalDetails,
        ...fields.personalDetails,
      } as PersonalDetails;
    }
    if (fields.renewalDetails !== undefined) {
      app.renewalDetails = {
        ...app.renewalDetails,
        ...fields.renewalDetails,
      } as RenewalDetails;
      // The licence category on a renewal is the licence being renewed.
      if (fields.renewalDetails.vehicleType) app.vehicleType = fields.renewalDetails.vehicleType;
    }
    if (fields.vehicleType !== undefined) app.vehicleType = fields.vehicleType;
    if (fields.rtoId !== undefined) app.rtoId = fields.rtoId;
    app.updatedAt = nowIso();
    db.applications.set(app.id, app);
    persistDb();
    return app;
  },

  // What "complete enough to submit" means, per journey. Shared with the
  // next-action resolver so the tracker and the review screen can never
  // disagree about whether the citizen is ready.
  missingFields(app: Application): string[] {
    const missing: string[] = [];
    if (!app.personalDetails?.fullName) missing.push("fullName");
    if (!app.rtoId) missing.push("rtoId");
    if (app.journeyType === "RENEW_LICENSE") {
      if (!isValidRenewalInput(app.renewalDetails ?? {})) missing.push("renewalDetails");
    } else if (!app.vehicleType) {
      missing.push("vehicleType");
    }
    return missing;
  },

  submit(applicationId: string): { ok: boolean; application?: Application; error?: string } {
    const db = getDb();
    const app = db.applications.get(applicationId);
    if (!app) return { ok: false, error: "Application not found." };
    // DOB is the authority on age wherever it is present — re-checked here
    // so a client that skipped or spoofed the form check still cannot get an
    // underage or impossible application through.
    const dobCheck = checkDob(app.personalDetails?.dob, app.vehicleType);
    if (!dobCheck.ok) {
      return {
        ok: false,
        error:
          dobCheck.problem === "underage"
            ? "Based on the date of birth given, the minimum age for this licence category isn't met."
            : "The date of birth on this application isn't valid. Please check it and try again.",
      };
    }
    if (this.missingFields(app).length > 0) {
      return { ok: false, error: "Required fields are missing. Please complete every section before submitting." };
    }
    // A renewal that is too far past expiry is not a renewal at all — this
    // is re-checked here, server-side, and never trusted from the client.
    if (app.journeyType === "RENEW_LICENSE" && app.renewalDetails) {
      const assessment = assessRenewal(app.renewalDetails);
      if (!assessment.canProceed) {
        return {
          ok: false,
          error: "This licence has been expired too long to renew. A fresh licence application is needed instead.",
        };
      }
    }
    return this.transition(applicationId, "APPLICATION_SUBMITTED");
  },
};

export type { PersonalDetails, VehicleType };
