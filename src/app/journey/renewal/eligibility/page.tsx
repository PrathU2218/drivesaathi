"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, FileHeart, Info } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { api } from "@/lib/api-client";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { StepHeader } from "@/components/journey/StepHeader";
import { StickyActionBar } from "@/components/journey/StickyActionBar";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { assessRenewal, type RenewalAssessment } from "@/lib/renewalRules";
import type { Application } from "@/types";

// Step 2: what this citizen's renewal actually involves, worked out from
// the expiry date and date of birth they entered. The assessment is a pure
// deterministic function (lib/renewalRules.ts) and the server re-checks the
// blocking outcome again at submit — the screen never decides eligibility
// on its own authority.
function RenewalEligibility() {
  const { t } = useI18n();
  const router = useRouter();
  const [application, setApplication] = useState<Application | null>(null);
  const [assessment, setAssessment] = useState<RenewalAssessment | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { application: app } = await api.applications.get();
        if (cancelled) return;
        setApplication(app);
        if (app.renewalDetails?.dob && app.renewalDetails?.expiryDate) {
          setAssessment(assessRenewal(app.renewalDetails));
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : t("common.error.generic"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [t]);

  async function handleContinue() {
    if (!assessment?.canProceed) {
      router.push("/journey/onboarding/vehicle");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.applications.advance("ELIGIBILITY_COMPLETE");
      router.push("/documents");
    } catch (e) {
      setError(e instanceof Error ? e.message : t("common.error.generic"));
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <Spinner label={t("common.loading")} />
      </div>
    );
  }

  if (!application?.renewalDetails || !assessment) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <StatusBanner kind="warning">{t("renewal.eligibility.missingDetails")}</StatusBanner>
        <button
          type="button"
          onClick={() => router.push("/journey/renewal")}
          className="touch-target mt-4 font-semibold text-[var(--color-primary)] underline"
        >
          {t("renewal.eligibility.enterDetails")}
        </button>
      </div>
    );
  }

  return (
    <div className="pb-28">
      <StepHeader current={2} total={4} backHref="/journey/renewal" />
      <div className="mx-auto max-w-2xl px-4 py-8">
        <h1 className="text-2xl font-bold text-[var(--color-text)] sm:text-3xl">
          {t("renewal.eligibility.title")}
        </h1>

        {error && (
          <div className="mt-4">
            <StatusBanner kind="error">{error}</StatusBanner>
          </div>
        )}

        <div
          className={`mt-6 rounded-xl border-2 p-5 ${
            assessment.canProceed
              ? "border-[var(--color-primary)] bg-[var(--color-secondary)]"
              : "border-[var(--color-warning)] bg-[var(--color-warning-bg)]"
          }`}
          role="status"
          aria-live="polite"
        >
          <div className="flex items-start gap-3">
            <CalendarClock size={20} className="mt-1 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-xl font-bold text-[var(--color-text)]">{t(assessment.titleKey)}</h2>
              <p className="mt-1 text-[var(--color-text-secondary)]">{t(assessment.messageKey)}</p>
            </div>
          </div>
        </div>

        {assessment.medicalCertificateLikely && (
          <Card className="mt-4">
            <div className="flex items-start gap-3">
              <FileHeart size={20} className="mt-0.5 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />
              <div>
                <h3 className="font-bold text-[var(--color-text)]">{t("renewal.medical.title")}</h3>
                <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{t("renewal.medical.body")}</p>
              </div>
            </div>
          </Card>
        )}

        <Card className="mt-4">
          <h3 className="font-bold text-[var(--color-text)]">{t("renewal.summary.title")}</h3>
          <dl className="mt-3 flex flex-col gap-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-[var(--color-text-secondary)]">{t("renewal.field.licenceNumber")}</dt>
              <dd className="font-semibold text-[var(--color-text)] break-all">
                {application.renewalDetails.licenceNumber}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[var(--color-text-secondary)]">{t("renewal.field.expiry")}</dt>
              <dd className="font-semibold text-[var(--color-text)]">{application.renewalDetails.expiryDate}</dd>
            </div>
          </dl>
        </Card>

        <p className="mt-4 flex items-start gap-2 text-sm text-[var(--color-text-secondary)]">
          <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          {t("renewal.note.stateVaries")}
        </p>
      </div>

      <StickyActionBar
        onBack={() => router.push("/journey/renewal")}
        onContinue={handleContinue}
        continueDisabled={saving}
        continueLabel={
          saving
            ? t("common.saving")
            : assessment.canProceed
              ? t("renewal.eligibility.continueCta")
              : t("renewal.eligibility.newLicenceCta")
        }
      />
    </div>
  );
}

export default function RenewalEligibilityPage() {
  return (
    <RequireAuth>
      <RenewalEligibility />
    </RequireAuth>
  );
}
