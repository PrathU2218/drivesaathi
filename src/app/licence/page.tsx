"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { api } from "@/lib/api-client";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { StatusBanner } from "@/components/ui/StatusBanner";
import type { DemoLicence } from "@/lib/licence";

// Deliberately NOT styled to resemble a real licence card: plain rows on the
// site's own surface, with a demo label above and below. A convincing replica
// of a government document is the one thing this screen must not be.
function LicenceView() {
  const { t } = useI18n();
  const router = useRouter();
  const [licence, setLicence] = useState<DemoLicence | null>(null);
  const [rtoName, setRtoName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.licence
      .get()
      .then((res) => {
        setLicence(res.licence);
        setRtoName(res.rtoName);
      })
      .catch(() => setLicence(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8">
        <Spinner label={t("common.loading")} />
      </div>
    );
  }

  if (!licence) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8">
        <h1 className="text-2xl font-bold text-[var(--color-text)]">{t("licence.title")}</h1>
        <div className="mt-4">
          <StatusBanner kind="warning">{t("licence.none")}</StatusBanner>
        </div>
        <div className="mt-6">
          <Button size="lg" onClick={() => router.push("/journey/select-service")}>
            {t("licence.startCta")}
          </Button>
        </div>
      </div>
    );
  }

  const rows: { label: string; value: string }[] = [
    { label: t("licence.field.name"), value: licence.holderName },
    { label: t("licence.field.number"), value: licence.licenceNumber },
    { label: t("licence.field.category"), value: t(`onboarding.vehicle.${licence.category}.title`) },
    ...(licence.dob ? [{ label: t("licence.field.dob"), value: licence.dob }] : []),
    { label: t("licence.field.issued"), value: licence.issueDate },
    { label: t("licence.field.validity"), value: String(licence.validUntilYear) },
    ...(rtoName ? [{ label: t("licence.field.rto"), value: rtoName }] : []),
  ];

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <div className="flex items-center gap-3">
        <BadgeCheck size={28} className="text-[var(--color-success)]" aria-hidden="true" />
        <h1 className="text-2xl font-bold text-[var(--color-text)] sm:text-3xl">{t("licence.title")}</h1>
      </div>
      <p className="mt-2 text-[var(--color-text-secondary)]">
        {t(licence.isRenewal ? "licence.subtitle.renewed" : "licence.subtitle.issued")}
      </p>

      <p className="mt-4 rounded-lg border border-[var(--color-warning)] bg-[var(--color-warning-bg)] px-3 py-2 text-sm font-semibold text-[var(--color-text)]">
        {t("licence.demoBadge")}
      </p>

      <dl className="mt-4 divide-y divide-[var(--color-border)] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
        {rows.map((row) => (
          <div key={row.label} className="flex flex-wrap justify-between gap-2 px-4 py-3">
            <dt className="text-sm text-[var(--color-text-secondary)]">{row.label}</dt>
            <dd className="text-sm font-semibold text-[var(--color-text)] break-all">{row.value}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-3 text-sm text-[var(--color-text-secondary)]">{t("licence.validityNote")}</p>

      <div className="mt-6">
        <Button size="lg" onClick={() => router.push("/journey/renewal")}>
          {t("licence.renewCta")}
        </Button>
      </div>
    </div>
  );
}

export default function LicencePage() {
  return (
    <RequireAuth>
      <LicenceView />
    </RequireAuth>
  );
}
