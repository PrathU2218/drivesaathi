"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Circle, ArrowRight } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { useAccessibility } from "@/lib/state/accessibility";
import { api } from "@/lib/api-client";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Spinner } from "@/components/ui/Spinner";
import { NextActionCard } from "@/components/journey/NextActionCard";
import { buildJourneySteps } from "@/lib/journeySteps";
import { resolveNextAction } from "@/lib/nextAction";
import { JOURNEY_STEP_ICONS } from "@/lib/journeyStepIcons";
import { Button } from "@/components/ui/Button";
import { useRouter } from "next/navigation";
import type { Application, JourneyStep } from "@/types";

function RouteViewPageContent() {
  const { t } = useI18n();
  const { simpleMode } = useAccessibility();
  const [application, setApplication] = useState<Application | null>(null);
  const [steps, setSteps] = useState<JourneyStep[]>([]);
  const [doneCount, setDoneCount] = useState(0);
  const router = useRouter();

  useEffect(() => {
    api.applications.get().then(({ application }) => {
      setApplication(application);
      const { steps, doneCount } = buildJourneySteps(application.state);
      setSteps(steps);
      setDoneCount(doneCount);
    });
  }, []);

  if (!application) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8">
        <Spinner label={t("common.loading")} />
      </div>
    );
  }

  // A completed journey must never be presented as something to continue.
  // Selecting a service from here creates a fresh application server-side,
  // so the finished one stays intact and viewable.
  if (application.state === "LICENCE_ISSUED") {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8">
        <h1 className="text-2xl font-bold text-[var(--color-text)] sm:text-3xl">{t("journeyDone.title")}</h1>
        <p
          className="mt-3 flex items-center gap-2 rounded-lg border border-[var(--color-success)] bg-[var(--color-secondary)] px-3 py-2 font-semibold text-[var(--color-text)]"
          role="status"
        >
          <CheckCircle2 size={18} className="text-[var(--color-success)]" aria-hidden="true" />
          {t("journeyDone.status")}
        </p>
        <p className="mt-3 text-[var(--color-text-secondary)]">{t("journeyDone.body")}</p>

        <div className="mt-6 flex flex-col gap-3">
          <Button size="lg" onClick={() => router.push("/licence")}>
            {t("journeyDone.viewCta")}
          </Button>
          <Button variant="secondary" onClick={() => router.push("/journey/renewal")}>
            {t("journeyDone.renewCta")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-2xl font-bold text-[var(--color-text)] sm:text-3xl">{t("journey.title")}</h1>
      <p className="mt-2 text-sm font-medium text-[var(--color-text-secondary)]">
        {t("journey.progress", { done: doneCount, total: steps.length })}
      </p>
      <div className="mt-3">
        <ProgressBar value={doneCount} max={steps.length} />
      </div>

      {simpleMode ? (
        <div className="mt-8 grid grid-cols-3 gap-3 sm:grid-cols-5">
          {steps.map((step) => {
            const Icon = JOURNEY_STEP_ICONS[step.id];
            const color =
              step.status === "complete"
                ? "var(--color-success)"
                : step.status === "current"
                  ? "var(--color-primary)"
                  : "var(--color-border)";
            return (
              <div
                key={step.id}
                className={`relative flex flex-col items-center gap-2 rounded-2xl border-4 p-3 py-5 ${
                  step.status === "current" ? "bg-[var(--color-secondary)]" : "bg-[var(--color-surface)]"
                }`}
                style={{ borderColor: color }}
              >
                {step.status === "complete" && (
                  <CheckCircle2
                    size={18}
                    color="var(--color-success)"
                    className="absolute right-1.5 top-1.5"
                    aria-hidden="true"
                  />
                )}
                <Icon size={32} color={color} aria-hidden="true" />
                <span
                  className={`text-center text-xs font-bold ${
                    step.status === "upcoming" ? "text-[var(--color-text-secondary)]" : "text-[var(--color-text)]"
                  }`}
                >
                  {t(`journey.step.${step.id}.shortLabel`)}
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <ol className="mt-8 flex flex-col gap-3">
          {steps.map((step) => (
            <li
              key={step.id}
              className={`flex items-start gap-4 rounded-xl border p-4 ${
                step.status === "current"
                  ? "border-[var(--color-primary)] bg-[var(--color-secondary)]"
                  : "border-[var(--color-border)] bg-[var(--color-surface)]"
              }`}
            >
              {step.status === "complete" ? (
                <CheckCircle2 size={22} color="var(--color-success)" className="mt-0.5 shrink-0" aria-hidden="true" />
              ) : step.status === "current" ? (
                <ArrowRight size={22} color="var(--color-primary)" className="mt-0.5 shrink-0" aria-hidden="true" />
              ) : (
                <Circle size={22} color="var(--color-border)" className="mt-0.5 shrink-0" aria-hidden="true" />
              )}
              <span>
                <span
                  className={`block font-bold ${
                    step.status === "upcoming" ? "text-[var(--color-text-secondary)]" : "text-[var(--color-text)]"
                  }`}
                >
                  {t(step.titleKey)}
                </span>
                <span className="block text-sm text-[var(--color-text-secondary)]">{t(step.descriptionKey)}</span>
              </span>
            </li>
          ))}
        </ol>
      )}

      <div className="mt-8">
        <NextActionCard nextAction={resolveNextAction(application)} />
      </div>
    </div>
  );
}

// Account-only: this screen reads or builds an application. The matching API
// routes reject unauthenticated calls independently — this wrapper just
// means the citizen lands on "Sign in to continue" instead of an error.
export default function RouteViewPage() {
  return (
    <RequireAuth>
      <RouteViewPageContent />
    </RequireAuth>
  );
}
