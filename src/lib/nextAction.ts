// The Next Action Resolver — single source of truth for "given the
// authoritative application state, what does the citizen see and do next."
//
// This consolidates three things that were previously computed separately
// and could drift out of sync with each other:
//   - journeySteps.ts's old nextActionRoute() (routing only)
//   - tracker.ts's old per-state nextAction i18n key (messaging only)
//   - five separate hand-maintained "is this state too early for this page"
//     arrays scattered across documents/application/payment/appointment/
//     track pages
//
// Deliberately kept free of any Node-only dependency (no fs/path), same as
// applicationStates.ts, so both the server (/api/tracker) and client pages
// can import it directly and always agree — per the "server is the source
// of truth, the frontend derives from server data" principle: callers pass
// in the `Application` object as fetched from the API, never invent one.

import type { Application, ApplicationState, JourneyType } from "@/types";
import { DEFAULT_JOURNEY_TYPE, stateOrderFor } from "@/lib/applicationStates";

export interface NextAction {
  state: ApplicationState;
  titleKey: string;
  messageKey: string;
  ctaKey: string;
  route: string;
  blocked: boolean;
  reasonKey?: string;
}

// Shared replacement for the five duplicated "early state" arrays: is this
// application at or past the minimum state a given page requires? Journey-
// aware, because the two journeys order their states differently.
export function isAtLeast(
  state: ApplicationState,
  minimum: ApplicationState,
  journeyType: JourneyType = DEFAULT_JOURNEY_TYPE
): boolean {
  const order = stateOrderFor(journeyType);
  return order.indexOf(state) >= order.indexOf(minimum);
}

type ActionEntry = Pick<NextAction, "titleKey" | "messageKey" | "ctaKey" | "route">;

const NEXT_ACTION_TABLE: Record<ApplicationState, ActionEntry> = {
  STARTED: {
    titleKey: "nextAction.STARTED.title",
    messageKey: "nextAction.STARTED.message",
    ctaKey: "nextAction.STARTED.cta",
    route: "/journey/select-service",
  },
  PROFILE_COMPLETE: {
    titleKey: "nextAction.PROFILE_COMPLETE.title",
    messageKey: "nextAction.PROFILE_COMPLETE.message",
    ctaKey: "nextAction.PROFILE_COMPLETE.cta",
    route: "/journey/eligibility",
  },
  ELIGIBILITY_COMPLETE: {
    titleKey: "nextAction.ELIGIBILITY_COMPLETE.title",
    messageKey: "nextAction.ELIGIBILITY_COMPLETE.message",
    ctaKey: "nextAction.ELIGIBILITY_COMPLETE.cta",
    route: "/documents",
  },
  DOCUMENTS_READY: {
    titleKey: "nextAction.DOCUMENTS_READY.title",
    messageKey: "nextAction.DOCUMENTS_READY.message",
    ctaKey: "nextAction.DOCUMENTS_READY.cta",
    // Not "/documents" (already done — that's how this state was reached).
    // The application page itself advances DOCUMENTS_READY -> APPLICATION_DRAFT
    // on load, so routing straight there is the correct next step.
    route: "/application",
  },
  APPLICATION_DRAFT: {
    titleKey: "nextAction.APPLICATION_DRAFT.title",
    messageKey: "nextAction.APPLICATION_DRAFT.message",
    ctaKey: "nextAction.APPLICATION_DRAFT.cta",
    route: "/application",
  },
  APPLICATION_SUBMITTED: {
    titleKey: "nextAction.APPLICATION_SUBMITTED.title",
    messageKey: "nextAction.APPLICATION_SUBMITTED.message",
    ctaKey: "nextAction.APPLICATION_SUBMITTED.cta",
    route: "/application/payment",
  },
  PAYMENT_COMPLETE: {
    titleKey: "nextAction.PAYMENT_COMPLETE.title",
    messageKey: "nextAction.PAYMENT_COMPLETE.message",
    ctaKey: "nextAction.PAYMENT_COMPLETE.cta",
    route: "/application/appointment",
  },
  APPOINTMENT_BOOKED: {
    titleKey: "nextAction.APPOINTMENT_BOOKED.title",
    messageKey: "nextAction.APPOINTMENT_BOOKED.message",
    ctaKey: "nextAction.APPOINTMENT_BOOKED.cta",
    route: "/application/appointment/view",
  },
  TEST_PENDING: {
    titleKey: "nextAction.TEST_PENDING.title",
    messageKey: "nextAction.TEST_PENDING.message",
    ctaKey: "nextAction.TEST_PENDING.cta",
    // Not "/track" — this card is itself shown on the tracker page, so
    // routing back to it was a dead click. The appointment view already has
    // the test's date/time/RTO and what to bring.
    route: "/application/appointment/view",
  },
  TEST_COMPLETED: {
    titleKey: "nextAction.TEST_COMPLETED.title",
    messageKey: "nextAction.TEST_COMPLETED.message",
    ctaKey: "nextAction.TEST_COMPLETED.cta",
    // Same fix as TEST_PENDING, and the same screen: it renders a
    // completed-test summary instead of the upcoming-test view once the
    // application has moved past TEST_PENDING (see appointment/view/page.tsx).
    route: "/application/appointment/view",
  },
  LICENCE_ISSUED: {
    titleKey: "nextAction.LICENCE_ISSUED.title",
    messageKey: "nextAction.LICENCE_ISSUED.message",
    ctaKey: "nextAction.LICENCE_ISSUED.cta",
    route: "/licence",
  },
};

// The only "blocked" case in this deterministic table on purpose — see
// README "Recent fixes" #7/#8: an application can reach APPLICATION_DRAFT
// state without yet having the personal/licence data submit() requires,
// because DOCUMENTS_READY -> APPLICATION_DRAFT only depends on documents,
// not the form fields. This is the one place state alone doesn't guarantee
// the citizen can actually proceed. Deliberately not a general rules
// engine — every other state's action is always available once reached.
function hasRequiredApplicationData(application: Application): boolean {
  const base = Boolean(application.personalDetails?.fullName && application.rtoId);
  if (!base) return false;
  if (application.journeyType === "RENEW_LICENSE") {
    const r = application.renewalDetails;
    return Boolean(r?.licenceNumber && r?.dob && r?.expiryDate && r?.vehicleType);
  }
  return Boolean(application.vehicleType);
}

// Renewal reuses most of the table but differs in wording (there is no
// learner's licence to prepare for) and in two routes: the renewal journey
// starts at its own licence-details screen, and the appointment is an RTO
// document-verification visit rather than a test slot. Only the entries
// that genuinely differ are overridden — everything else stays shared, so
// the two journeys can't drift apart in the places they agree.
const RENEWAL_OVERRIDES: Partial<Record<ApplicationState, ActionEntry>> = {
  STARTED: {
    titleKey: "nextAction.renew.STARTED.title",
    messageKey: "nextAction.renew.STARTED.message",
    ctaKey: "nextAction.renew.STARTED.cta",
    route: "/journey/renewal",
  },
  PROFILE_COMPLETE: {
    titleKey: "nextAction.renew.PROFILE_COMPLETE.title",
    messageKey: "nextAction.renew.PROFILE_COMPLETE.message",
    ctaKey: "nextAction.renew.PROFILE_COMPLETE.cta",
    route: "/journey/renewal/eligibility",
  },
  ELIGIBILITY_COMPLETE: {
    titleKey: "nextAction.renew.ELIGIBILITY_COMPLETE.title",
    messageKey: "nextAction.renew.ELIGIBILITY_COMPLETE.message",
    ctaKey: "nextAction.renew.ELIGIBILITY_COMPLETE.cta",
    route: "/documents",
  },
  DOCUMENTS_READY: {
    titleKey: "nextAction.renew.DOCUMENTS_READY.title",
    messageKey: "nextAction.renew.DOCUMENTS_READY.message",
    ctaKey: "nextAction.renew.DOCUMENTS_READY.cta",
    route: "/application",
  },
  APPLICATION_DRAFT: {
    titleKey: "nextAction.renew.APPLICATION_DRAFT.title",
    messageKey: "nextAction.renew.APPLICATION_DRAFT.message",
    ctaKey: "nextAction.renew.APPLICATION_DRAFT.cta",
    route: "/application",
  },
  APPOINTMENT_BOOKED: {
    titleKey: "nextAction.renew.APPOINTMENT_BOOKED.title",
    messageKey: "nextAction.renew.APPOINTMENT_BOOKED.message",
    ctaKey: "nextAction.renew.APPOINTMENT_BOOKED.cta",
    route: "/application/appointment/view",
  },
  LICENCE_ISSUED: {
    titleKey: "nextAction.renew.LICENCE_ISSUED.title",
    messageKey: "nextAction.renew.LICENCE_ISSUED.message",
    ctaKey: "nextAction.renew.LICENCE_ISSUED.cta",
    route: "/licence",
  },
};

export function resolveNextAction(application: Application): NextAction {
  const journeyType = application.journeyType ?? DEFAULT_JOURNEY_TYPE;
  const entry =
    (journeyType === "RENEW_LICENSE" ? RENEWAL_OVERRIDES[application.state] : undefined) ??
    NEXT_ACTION_TABLE[application.state];
  const blocked = application.state === "APPLICATION_DRAFT" && !hasRequiredApplicationData(application);
  return {
    state: application.state,
    ...entry,
    blocked,
    reasonKey: blocked ? "nextAction.blocked.missingInfo" : undefined,
  };
}
