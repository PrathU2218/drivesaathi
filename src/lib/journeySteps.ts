import type { ApplicationState, JourneyStep, JourneyStepId } from "@/types";
import { APPLICATION_STATE_ORDER } from "@/lib/applicationStates";

const STEP_ORDER: { id: JourneyStepId; doneAt: ApplicationState }[] = [
  { id: "choose_route", doneAt: "ELIGIBILITY_COMPLETE" },
  { id: "prepare_learners", doneAt: "PAYMENT_COMPLETE" },
  { id: "learners_test", doneAt: "APPOINTMENT_BOOKED" },
  { id: "driving_test", doneAt: "TEST_COMPLETED" },
  { id: "licence_issued", doneAt: "LICENCE_ISSUED" },
];

function idx(state: ApplicationState) {
  return APPLICATION_STATE_ORDER.indexOf(state);
}

export function buildJourneySteps(currentState: ApplicationState): { steps: JourneyStep[]; doneCount: number } {
  const currentIdx = idx(currentState);
  let doneCount = 0;
  let currentAssigned = false;

  const steps: JourneyStep[] = STEP_ORDER.map(({ id, doneAt }) => {
    const isDone = currentIdx >= idx(doneAt);
    if (isDone) doneCount += 1;
    let status: JourneyStep["status"];
    if (isDone) {
      status = "complete";
    } else if (!currentAssigned) {
      status = "current";
      currentAssigned = true;
    } else {
      status = "upcoming";
    }
    return {
      id,
      titleKey: `journey.step.${id}.title`,
      descriptionKey: `journey.step.${id}.desc`,
      status,
    };
  });

  return { steps, doneCount };
}
