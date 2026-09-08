"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Car, MessageSquareText, RefreshCw, Repeat } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { api } from "@/lib/api-client";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { SelectableCard } from "@/components/ui/Card";
import { StepHeader } from "@/components/journey/StepHeader";
import { StatusBanner } from "@/components/ui/StatusBanner";

// Two real services now, not one plus a placeholder. The card the citizen
// taps IS the primary action for this screen — there is no separate
// "continue" button competing with it.
function ServiceChoice() {
  const { t } = useI18n();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function choose(journeyType: "NEW_LICENSE" | "RENEW_LICENSE", destination: string) {
    setBusy(true);
    setError(null);
    try {
      await api.applications.setJourney(journeyType);
      router.push(destination);
    } catch (e) {
      // A citizen who already holds a licence can't start a second
      // first-time application — recognise that instead of showing an
      // error, and take them straight to the licence they already have.
      const code = e instanceof Error ? (e as Error & { code?: string }).code : undefined;
      if (code === "ALREADY_LICENSED") {
        router.push("/licence");
        return;
      }
      // The other real failure case: an application already in progress on
      // the other journey. Say so plainly rather than silently doing nothing.
      setError(e instanceof Error ? e.message : t("common.error.generic"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pb-10">
      <StepHeader current={1} total={5} backHref="/" />
      <div className="mx-auto max-w-2xl px-4 py-8">
        <h1 className="text-2xl font-bold text-[var(--color-text)] sm:text-3xl">{t("service.title")}</h1>
        <p className="mt-2 text-[var(--color-text-secondary)]">{t("service.subtitle")}</p>

        {error && (
          <div className="mt-4">
            <StatusBanner kind="warning">{error}</StatusBanner>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-4">
          <SelectableCard
            disabled={busy}
            onClick={() => choose("NEW_LICENSE", "/journey/onboarding/vehicle")}
            className="flex items-center gap-4"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary)]">
              <Car size={24} color="white" aria-hidden="true" />
            </span>
            <span className="flex-1">
              <span className="block text-lg font-bold text-[var(--color-text)]">{t("service.first.title")}</span>
              <span className="block text-sm text-[var(--color-text-secondary)]">{t("service.first.body")}</span>
            </span>
            <ArrowRight size={20} className="shrink-0 text-[var(--color-primary)]" aria-hidden="true" />
          </SelectableCard>

          <SelectableCard
            disabled={busy}
            onClick={() => choose("RENEW_LICENSE", "/journey/renewal")}
            className="flex items-center gap-4"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary)]">
              <RefreshCw size={24} color="white" aria-hidden="true" />
            </span>
            <span className="flex-1">
              <span className="block text-lg font-bold text-[var(--color-text)]">{t("service.renew.title")}</span>
              <span className="block text-sm text-[var(--color-text-secondary)]">{t("service.renew.body")}</span>
            </span>
            <ArrowRight size={20} className="shrink-0 text-[var(--color-primary)]" aria-hidden="true" />
          </SelectableCard>

          <div className="flex items-center gap-4 rounded-xl border border-dashed border-[var(--color-border)] p-5 opacity-70">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--color-secondary)]">
              <Repeat size={20} color="var(--color-text-secondary)" aria-hidden="true" />
            </span>
            <span className="flex-1">
              <span className="block text-base font-semibold text-[var(--color-text)]">{t("service.replace.title")}</span>
            </span>
            <span className="rounded-full bg-[var(--color-secondary)] px-2.5 py-1 text-xs font-semibold text-[var(--color-text-secondary)]">
              {t("service.comingSoon")}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => router.push("/journey/quick-check")}
          className="mt-6 flex w-full items-center gap-3 rounded-xl border border-dashed border-[var(--color-primary)] bg-[var(--color-secondary)] p-4 text-left"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary)]">
            <MessageSquareText size={18} color="white" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-sm font-semibold text-[var(--color-text)]">
              {t("service.quickCheck.prompt")}
            </span>
            <span className="block text-sm font-bold text-[var(--color-primary)] underline">
              {t("service.quickCheck.cta")}
            </span>
          </span>
        </button>
      </div>
    </div>
  );
}

export default function SelectServicePage() {
  return (
    <RequireAuth>
      <ServiceChoice />
    </RequireAuth>
  );
}
