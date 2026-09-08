"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useI18n } from "@/lib/i18n";
import { useAuth, type PendingClaim } from "@/lib/state/auth";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { StatusBanner } from "@/components/ui/StatusBanner";

// §2E: the citizen explored eligibility without an account. Now that they
// have one, they decide what happens to that work — we neither silently
// absorb it nor silently throw it away.
function ContinueChoice() {
  const { t } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const { user, loading, pendingClaim, refresh } = useAuth();
  const [claim, setClaim] = useState<PendingClaim | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nextPath = params.get("next") || "/journey/select-service";

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace(`/login?next=${encodeURIComponent(nextPath)}`);
      return;
    }
    if (pendingClaim) setClaim(pendingClaim);
    else router.replace(nextPath);
  }, [loading, user, pendingClaim, router, nextPath]);

  async function decide(decision: "claim" | "discard") {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "claim", decision }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error ?? t("auth.error.generic"));
        return;
      }
      await refresh();
      router.push(nextPath);
    } catch {
      setError(t("auth.error.generic"));
    } finally {
      setBusy(false);
    }
  }

  if (!claim) {
    return (
      <div className="mx-auto max-w-md px-4 py-10">
        <Spinner label={t("auth.checking")} />
      </div>
    );
  }

  const journeyLabel =
    claim.journeyType === "RENEW_LICENSE" ? t("service.renew.title") : t("service.first.title");

  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <h1 className="text-2xl font-bold text-[var(--color-text)]">{t("auth.claim.title")}</h1>
      <p className="mt-2 text-[var(--color-text-secondary)]">{t("auth.claim.body")}</p>

      {error && (
        <div className="mt-4">
          <StatusBanner kind="error">{error}</StatusBanner>
        </div>
      )}

      <Card className="mt-6">
        <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-text-secondary)]">
          {t("auth.claim.foundLabel")}
        </p>
        <p className="mt-1 text-lg font-bold text-[var(--color-text)]">{journeyLabel}</p>
        <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
          {t(`tracker.stage.${claim.state === "ELIGIBILITY_COMPLETE" ? "eligibility" : "started"}`)}
        </p>
      </Card>

      <div className="mt-6 flex flex-col gap-3">
        <Button size="lg" disabled={busy} onClick={() => decide("claim")}>
          {t("auth.claim.continueCta")}
        </Button>
        <Button variant="secondary" disabled={busy} onClick={() => decide("discard")}>
          {t("auth.claim.freshCta")}
        </Button>
      </div>
    </div>
  );
}

export default function ContinuePage() {
  return (
    <Suspense fallback={null}>
      <ContinueChoice />
    </Suspense>
  );
}
