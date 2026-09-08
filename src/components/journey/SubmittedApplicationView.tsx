"use client";

import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { Application, DocumentItem, Rto } from "@/types";

// Read-only record of a submitted application. Rendered instead of the
// wizard once the state machine says the application is locked, so the
// citizen is never offered an edit the server would reject. The server
// refuses the write regardless — this is the front half of defense in depth,
// not a replacement for it.
export function SubmittedApplicationView({
  application,
  rto,
  documents,
}: {
  application: Application;
  rto: Rto | null;
  documents: DocumentItem[];
}) {
  const { t } = useI18n();
  const router = useRouter();

  const rows: { label: string; value: string }[] = [
    { label: t("review.field.name"), value: application.personalDetails?.fullName ?? "—" },
    { label: t("review.field.dob"), value: application.personalDetails?.dob ?? "—" },
    { label: t("review.field.mobile"), value: application.personalDetails?.mobile ?? "—" },
    { label: t("review.field.address"), value: application.personalDetails?.address ?? "—" },
    {
      label: t("review.section.licence"),
      value: application.vehicleType ? t(`onboarding.vehicle.${application.vehicleType}.title`) : "—",
    },
    { label: t("review.field.rto"), value: rto?.name ?? "—" },
  ];

  if (application.journeyType === "RENEW_LICENSE" && application.renewalDetails) {
    rows.splice(4, 0, {
      label: t("review.section.existingLicence"),
      value: application.renewalDetails.licenceNumber,
    });
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-2xl font-bold text-[var(--color-text)] sm:text-3xl">{t("submitted.title")}</h1>

      <p
        className="mt-3 flex items-center gap-2 rounded-lg border border-[var(--color-success)] bg-[var(--color-secondary)] px-3 py-2 font-semibold text-[var(--color-text)]"
        role="status"
      >
        <CheckCircle2 size={18} className="text-[var(--color-success)]" aria-hidden="true" />
        {t("submitted.statusSubmitted")}
      </p>

      <p className="mt-3 text-[var(--color-text-secondary)]">{t("submitted.explain")}</p>

      <h2 className="mt-6 text-lg font-bold text-[var(--color-text)]">{t("submitted.detailsHeading")}</h2>
      <dl className="mt-2 divide-y divide-[var(--color-border)] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
        {rows.map((row) => (
          <div key={row.label} className="flex flex-wrap justify-between gap-2 px-4 py-3">
            <dt className="text-sm text-[var(--color-text-secondary)]">{row.label}</dt>
            <dd className="text-sm font-semibold text-[var(--color-text)] break-all">{row.value}</dd>
          </div>
        ))}
      </dl>

      {documents.length > 0 && (
        <>
          <h2 className="mt-6 text-lg font-bold text-[var(--color-text)]">{t("submitted.documentsHeading")}</h2>
          <Card className="mt-2">
            <ul className="flex flex-col gap-2">
              {documents
                .filter((doc) => doc.status === "ready")
                .map((doc) => (
                  <li key={doc.id} className="flex items-start gap-2">
                    <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-[var(--color-success)]" aria-hidden="true" />
                    <span className="text-[var(--color-text)]">{t(doc.titleKey)}</span>
                  </li>
                ))}
            </ul>
          </Card>
        </>
      )}

      {/* One action, and it is the citizen's actual next step — not an edit
          they are no longer allowed to make. */}
      <div className="mt-8">
        <Button size="lg" onClick={() => router.push("/track")}>
          {t("submitted.trackCta")}
        </Button>
      </div>
    </div>
  );
}
