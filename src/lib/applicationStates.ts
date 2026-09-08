// Pure application-state-machine constants and rules, deliberately kept
// free of any Node-only dependency (no fs/path) so this file can be
// imported from both server code and client components alike — unlike
// db.ts, which now touches the filesystem for persistence and can only be
// imported server-side. journeySteps.ts (used by a "use client" page)
// imports from here directly for exactly that reason.
//
// The state ORDER is now per journey type. A renewal is not a shortened
// new-licence application: there is no learner's licence and no learner's
// or driving test in the normal case, so pushing a renewal through
// TEST_PENDING / TEST_COMPLETED would have meant showing the citizen
// milestones that do not exist for them. Rather than a second parallel
// state machine, the same ApplicationState union is reused and each
// journey declares which subset, in which order, applies to it.

import type { ApplicationState, JourneyType } from "@/types";

export const NEW_LICENSE_STATE_ORDER: ApplicationState[] = [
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
];

// Renewal: PROFILE_COMPLETE = existing licence details captured,
// ELIGIBILITY_COMPLETE = renewal window confirmed, then documents,
// application, submit, demo fee, one RTO verification appointment, issued.
// No learner's stage and no driving test.
export const RENEW_LICENSE_STATE_ORDER: ApplicationState[] = [
  "STARTED",
  "PROFILE_COMPLETE",
  "ELIGIBILITY_COMPLETE",
  "DOCUMENTS_READY",
  "APPLICATION_DRAFT",
  "APPLICATION_SUBMITTED",
  "PAYMENT_COMPLETE",
  "APPOINTMENT_BOOKED",
  "LICENCE_ISSUED",
];

export const JOURNEY_STATE_ORDER: Record<JourneyType, ApplicationState[]> = {
  NEW_LICENSE: NEW_LICENSE_STATE_ORDER,
  RENEW_LICENSE: RENEW_LICENSE_STATE_ORDER,
};

export const DEFAULT_JOURNEY_TYPE: JourneyType = "NEW_LICENSE";

// Kept as the new-licence order so existing imports (the db.ts re-export,
// the /api/applications advance schema, older tests) keep their exact
// previous meaning. Journey-aware code calls stateOrderFor() instead.
export const APPLICATION_STATE_ORDER: ApplicationState[] = NEW_LICENSE_STATE_ORDER;

export function stateOrderFor(journeyType: JourneyType = DEFAULT_JOURNEY_TYPE): ApplicationState[] {
  return JOURNEY_STATE_ORDER[journeyType] ?? NEW_LICENSE_STATE_ORDER;
}

export function stateIndex(
  state: ApplicationState,
  journeyType: JourneyType = DEFAULT_JOURNEY_TYPE
): number {
  return stateOrderFor(journeyType).indexOf(state);
}

export function isStateInJourney(state: ApplicationState, journeyType: JourneyType): boolean {
  return stateIndex(state, journeyType) !== -1;
}

// "Past the point of editing." Pure and client-safe, so the API, the
// application screen and the documents screen all agree without any of them
// importing the server-only service layer.
export function isApplicationLocked(
  state: ApplicationState,
  journeyType: JourneyType = DEFAULT_JOURNEY_TYPE
): boolean {
  const order = stateOrderFor(journeyType);
  return order.indexOf(state) >= order.indexOf("APPLICATION_SUBMITTED");
}

export function canTransition(
  from: ApplicationState,
  to: ApplicationState,
  journeyType: JourneyType = DEFAULT_JOURNEY_TYPE
): boolean {
  const order = stateOrderFor(journeyType);
  const fromIdx = order.indexOf(from);
  const toIdx = order.indexOf(to);
  // A state that does not belong to this journey can never be reached —
  // this is what stops a renewal being pushed into TEST_PENDING.
  if (fromIdx === -1 || toIdx === -1) return false;
  // Only allow moving forward one step at a time, or re-saving the same state.
  return toIdx === fromIdx || toIdx === fromIdx + 1;
}
