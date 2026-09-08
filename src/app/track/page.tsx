"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Circle, MapPinned } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { useAccessibility } from "@/lib/state/accessibility";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { NextActionCard } from "@/components/journey/NextActionCard";
import { SafetyTipCard } from "@/components/journey/SafetyTipCard";
import { isAtLeast, type NextAction } from "@/lib/nextAction";
import type { Application, ApplicationState, JourneyType } from "@/types";

interface TrackerStage {
  state: ApplicationState;
  labelKey: string;
  explainKey: string;
  status: "done" | "current" | "upcoming";
}

// Per journey: a renewal has no test, so its only remaining milestone after
// the RTO appointment is the licence being reissued.
const SIMULATE_NEXT: Record<JourneyType, Partial<Record<ApplicationState, { to: ApplicationState; labelKey: string }>>> = {
  NEW_LICENSE: {
    APPOINTMENT_BOOKED: { to: "TEST_PENDING", labelKey: "tracker.simulate.testPending" },
    TEST_PENDING: { to: "TEST_COMPLETED", labelKey: "tracker.simulate.testCompleted" },
    TEST_COMPLETED: { to: "LICENCE_ISSUED", labelKey: "tracker.simulate.issued" },
  },
  RENEW_LICENSE: {
    APPOINTMENT_BOOKED: { to: "LICENCE_ISSUED", labelKey: "tracker.simulate.renewIssued" },
  },
};

function TrackPageContent() {
  const { t } = useI18n();
  const { simpleMode } = useAccessibility();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [application, setApplication] = useState<Application | null>(null);
  const [stages, setStages] = useState<TrackerStage[]>([]);
  const [nextAction, setNextAction] = useState<NextAction | null>(null);
  const [simulating, setSimulating] = useState(false);

  const load = async () => {
    const { application, tracker } = await api.tracker.get();
    setApplication(application);
    setStages(tracker.stages as TrackerStage[]);
    setNextAction(tracker.nextAction);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const simulate = async (to: ApplicationState) => {
    setSimulating(true);
    try {
      await api.applications.simulateNext(to);
      await load();
    } finally {
      setSimulating(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-xl px-4 py-8">
        <Spinner label={t("common.loading")} />
      </div>
    );
  }

  // Minimum state to have a meaningful tracker to show — replaces a
  // hand-maintained "early states" array with the shared threshold check
  // (see src/lib/nextAction.ts) used identically by every guarded page.
  if (!application || !isAtLeast(application.state, "APPLICATION_SUBMITTED", application?.journeyType)) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center">
        <MapPinned size={40} color="var(--color-text-secondary)" className="mx-auto" aria-hidden="true" />
        <h1 className="mt-4 text-2xl font-bold text-[var(--color-text)]">{t("tracker.empty.title")}</h1>
        <p className="mt-2 text-[var(--color-text-secondary)]">{t("tracker.empty.body")}</p>
        <div className="mt-6">
          <Button size="lg" onClick={() => router.push("/journey/select-service")}>
            {t("tracker.empty.cta")}
          </Button>
        </div>
      </div>
    );
  }

  const nextSim = SIMULATE_NEXT[application.journeyType][application.state];

  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <h1 className="text-2xl font-bold text-[var(--color-text)] sm:text-3xl">{t("tracker.title")}</h1>
      {/* Which journey this tracker is for — the citizen should never have to
          guess whether they are looking at a new licence or a renewal. */}
      <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-[var(--color-text-secondary)]">
        <span className="rounded-full bg-[var(--color-secondary)] px-3 py-1 font-semibold text-[var(--color-primary)]">
          {t(application.journeyType === "RENEW_LICENSE" ? "service.renew.title" : "service.first.title")}
        </span>
        <span className="break-all">{application.id}</span>
      </p>

      {nextAction && (
        <div className="mt-6">
          <NextActionCard nextAction={nextAction} />
        </div>
      )}

      <ol className="mt-6 flex flex-col gap-3">
        {stages.map((stage) => (
          <li
            key={stage.state}
            className={`rounded-xl border p-4 ${
              stage.status === "current"
                ? "border-[var(--color-primary)] bg-[var(--color-secondary)]"
                : "border-[var(--color-border)] bg-[var(--color-surface)]"
            }`}
          >
            <div className="flex items-start gap-3">
              {stage.status === "done" ? (
                <CheckCircle2
                  size={simpleMode ? 30 : 20}
                  color="var(--color-success)"
                  className="mt-0.5 shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <Circle
                  size={simpleMode ? 30 : 20}
                  color={stage.status === "current" ? "var(--color-primary)" : "var(--color-border)"}
                  className="mt-0.5 shrink-0"
                  aria-hidden="true"
                />
              )}
              <div>
                <p
                  className={`font-bold ${simpleMode ? "text-lg" : ""} ${
                    stage.status === "upcoming" ? "text-[var(--color-text-secondary)]" : "text-[var(--color-text)]"
                  }`}
                >
                  {t(stage.labelKey)}
                </p>
                {!simpleMode && stage.status !== "upcoming" && (
                  <p className="text-sm text-[var(--color-text-secondary)]">{t(stage.explainKey)}</p>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-6">
        <SafetyTipCard application={application} />
      </div>

      {nextSim && (
        <div className="mt-6 rounded-xl border border-dashed border-[var(--color-border)] p-4">
          <p className="mb-3 text-xs text-[var(--color-text-secondary)]">{t("tracker.simulate.note")}</p>
          <Button variant="secondary" onClick={() => simulate(nextSim.to)} disabled={simulating}>
            {t(nextSim.labelKey)}
          </Button>
        </div>
      )}
    </div>
  );
}

// Account-only: this screen reads or builds an application. The matching API
// routes reject unauthenticated calls independently — this wrapper just
// means the citizen lands on "Sign in to continue" instead of an error.
export default function TrackPage() {
  return (
    <RequireAuth>
      <TrackPageContent />
    </RequireAuth>
  );
}
