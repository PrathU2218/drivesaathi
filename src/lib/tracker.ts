import type { Application, ApplicationState, JourneyType } from "@/types";
import { DEFAULT_JOURNEY_TYPE, stateOrderFor } from "@/lib/applicationStates";
import { resolveNextAction, type NextAction } from "@/lib/nextAction";

export interface TrackerStage {
  state: ApplicationState;
  labelKey: string;
  status: "done" | "current" | "upcoming";
  explainKey: string;
}

const STAGE_LABELS: Record<ApplicationState, { labelKey: string; explainKey: string }> = {
  STARTED: { labelKey: "tracker.stage.started", explainKey: "tracker.explain.started" },
  PROFILE_COMPLETE: { labelKey: "tracker.stage.profile", explainKey: "tracker.explain.profile" },
  ELIGIBILITY_COMPLETE: { labelKey: "tracker.stage.eligibility", explainKey: "tracker.explain.eligibility" },
  DOCUMENTS_READY: { labelKey: "tracker.stage.documents", explainKey: "tracker.explain.documents" },
  APPLICATION_DRAFT: { labelKey: "tracker.stage.draft", explainKey: "tracker.explain.draft" },
  APPLICATION_SUBMITTED: { labelKey: "tracker.stage.submitted", explainKey: "tracker.explain.submitted" },
  PAYMENT_COMPLETE: { labelKey: "tracker.stage.payment", explainKey: "tracker.explain.payment" },
  APPOINTMENT_BOOKED: { labelKey: "tracker.stage.appointment", explainKey: "tracker.explain.appointment" },
  TEST_PENDING: { labelKey: "tracker.stage.testPending", explainKey: "tracker.explain.testPending" },
  TEST_COMPLETED: { labelKey: "tracker.stage.testCompleted", explainKey: "tracker.explain.testCompleted" },
  LICENCE_ISSUED: { labelKey: "tracker.stage.issued", explainKey: "tracker.explain.issued" },
};

// Collapsed to the citizen-facing milestones rather than every internal
// state. Generated per journey type from the same state order the state
// machine uses, so this is one tracker driven by server state — not two
// hard-coded trackers that could drift from the real states.
const VISIBLE_BY_JOURNEY: Record<JourneyType, ApplicationState[]> = {
  NEW_LICENSE: [
    "DOCUMENTS_READY",
    "APPLICATION_SUBMITTED",
    "PAYMENT_COMPLETE",
    "APPOINTMENT_BOOKED",
    "TEST_PENDING",
    "TEST_COMPLETED",
    "LICENCE_ISSUED",
  ],
  // No learner's stage and no test: a renewal is verified at the RTO and
  // reissued. Showing test milestones here would be inventing steps.
  RENEW_LICENSE: [
    "DOCUMENTS_READY",
    "APPLICATION_SUBMITTED",
    "PAYMENT_COMPLETE",
    "APPOINTMENT_BOOKED",
    "LICENCE_ISSUED",
  ],
};

const RENEWAL_STAGE_LABELS: Partial<Record<ApplicationState, { labelKey: string; explainKey: string }>> = {
  APPOINTMENT_BOOKED: {
    labelKey: "tracker.renew.stage.appointment",
    explainKey: "tracker.renew.explain.appointment",
  },
  LICENCE_ISSUED: { labelKey: "tracker.renew.stage.issued", explainKey: "tracker.renew.explain.issued" },
};

export function visibleStagesFor(journeyType: JourneyType): ApplicationState[] {
  return VISIBLE_BY_JOURNEY[journeyType] ?? VISIBLE_BY_JOURNEY.NEW_LICENSE;
}

export function buildTracker(application: Application): {
  journeyType: JourneyType;
  stages: TrackerStage[];
  nextAction: NextAction;
} {
  const journeyType = application.journeyType ?? DEFAULT_JOURNEY_TYPE;
  const order = stateOrderFor(journeyType);
  const currentIdx = order.indexOf(application.state);

  const stages: TrackerStage[] = visibleStagesFor(journeyType).map((state) => {
    const stageIdx = order.indexOf(state);
    const status: TrackerStage["status"] =
      stageIdx < currentIdx ? "done" : stageIdx === currentIdx ? "current" : "upcoming";
    const labels =
      (journeyType === "RENEW_LICENSE" ? RENEWAL_STAGE_LABELS[state] : undefined) ?? STAGE_LABELS[state];
    return { state, status, ...labels };
  });

  // The "what's next" message/CTA/route now comes from the single Next
  // Action Resolver (src/lib/nextAction.ts) instead of a separate
  // tracker-only key lookup, so the tracker and the journey page can never
  // disagree about what the citizen should do next.
  return { journeyType, stages, nextAction: resolveNextAction(application) };
}
