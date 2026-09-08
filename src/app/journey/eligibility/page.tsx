"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useAccessibility } from "@/lib/state/accessibility";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { StepHeader } from "@/components/journey/StepHeader";
import type { EligibilityCheck } from "@/types";

export default function EligibilityPage() {
  const { t } = useI18n();
  const { simpleMode } = useAccessibility();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<EligibilityCheck | null>(null);
  const [advancing, setAdvancing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      const { profile } = await api.journey.get();
      if (!profile?.vehicleType || !profile?.state || !profile?.age) {
        router.replace("/journey/onboarding/vehicle");
        return;
      }
      const { result } = await api.eligibility.check({
        vehicleType: profile.vehicleType,
        age: profile.age,
        state: profile.state,
      });
      if (!cancelled) {
        setResult(result);
        setLoading(false);
      }
    }
    run();
    return () => {
      cancelled = true;
    };
  }, [router]);

  const handleContinue = async () => {
    setAdvancing(true);
    try {
      await api.applications.advance("ELIGIBILITY_COMPLETE");
      router.push("/journey/route-view");
    } finally {
      setAdvancing(false);
    }
  };

  return (
    <div className="pb-28">
      <StepHeader current={5} total={5} backHref="/journey/onboarding/age" />
      <div className="mx-auto max-w-2xl px-4 py-8">
        {loading && <Spinner label={t("eligibility.checking")} />}

        {!loading && result && (
          <>
            <div className="flex items-center gap-3">
              {result.isEligible ? (
                <CheckCircle2 size={simpleMode ? 48 : 32} color="var(--color-success)" aria-hidden="true" />
              ) : (
                <XCircle size={simpleMode ? 48 : 32} color="var(--color-error)" aria-hidden="true" />
              )}
              <h1 className="text-2xl font-bold text-[var(--color-text)] sm:text-3xl">
                {result.isEligible ? t("eligibility.eligible.title") : t("eligibility.ineligible.title")}
              </h1>
            </div>

            <ul className="mt-6 flex flex-col gap-3">
              {result.reasons.map((reason) => (
                <li
                  key={reason.label}
                  className="flex items-start gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
                >
                  {reason.met ? (
                    <CheckCircle2
                      size={simpleMode ? 28 : 20}
                      color="var(--color-success)"
                      className="mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <XCircle
                      size={simpleMode ? 28 : 20}
                      color="var(--color-error)"
                      className="mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span className={`text-[var(--color-text)] ${simpleMode ? "text-lg font-bold" : ""}`}>
                    {t(simpleMode ? reason.label : reason.detail)}
                  </span>
                </li>
              ))}
            </ul>

            <p className="mt-6 rounded-xl bg-[var(--color-secondary)] p-4 text-sm text-[var(--color-text-secondary)]">
              {t(simpleMode ? "eligibility.guidanceNote.short" : "eligibility.guidanceNote")}
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              {result.isEligible ? (
                <Button size="lg" onClick={handleContinue} disabled={advancing}>
                  {t("eligibility.cta.continue")}
                </Button>
              ) : (
                <>
                  <Button variant="secondary" size="lg" onClick={() => router.push("/journey/onboarding/vehicle")}>
                    {t("eligibility.cta.review")}
                  </Button>
                  <Button size="lg" onClick={() => router.push("/journey/onboarding/vehicle")}>
                    {t("eligibility.cta.change")}
                  </Button>
                  <Button variant="ghost" size="lg" onClick={() => router.push("/help")}>
                    {t("eligibility.cta.guidance")}
                  </Button>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
