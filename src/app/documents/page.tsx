"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileText } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { isApplicationLocked } from "@/lib/applicationStates";
import { DocumentAssist } from "@/components/journey/DocumentAssist";
import { useAccessibility } from "@/lib/state/accessibility";
import { api } from "@/lib/api-client";
import { iconForDocument } from "@/lib/documentIcons";
import { isAtLeast } from "@/lib/nextAction";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { StatusBanner } from "@/components/ui/StatusBanner";
import type { DocumentItem } from "@/types";

function shortLabelKey(titleKey: string) {
  return titleKey.replace(/\.title$/, ".shortLabel");
}

function DocumentsPageContent() {
  const { t } = useI18n();
  const { simpleMode } = useAccessibility();
  const router = useRouter();
  const [documents, setDocuments] = useState<DocumentItem[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  // Set from the authoritative application state — after submission this page
  // becomes a record of what was submitted, not an editable stage.
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    async function load() {
      const { application } = await api.applications.get();
      if (!isAtLeast(application.state, "ELIGIBILITY_COMPLETE", application.journeyType)) {
        router.replace("/journey/select-service");
        return;
      }
      setLocked(isApplicationLocked(application.state, application.journeyType));
      const { documents } = await api.documents.list();
      setDocuments(documents);

      // Documents are retained for the browser session. A renewal started
      // after an issued first licence therefore arrives with its required
      // documents already marked ready. In that case there is no document
      // button for the citizen to press, so advance the *new* application
      // here instead of leaving it at ELIGIBILITY_COMPLETE and bouncing
      // Continue straight back to this page. advanceMilestone is idempotent,
      // making this safe for ordinary re-entry too.
      const requiredReady = documents.filter((doc) => doc.required).every((doc) => doc.status === "ready");
      if (requiredReady && !isApplicationLocked(application.state, application.journeyType)) {
        await api.applications.advance("DOCUMENTS_READY").catch(() => {});
      }
    }
    load();
  }, [router]);

  const markReady = async (id: string) => {
    if (locked) return;
    setBusyId(id);
    try {
      const { documents } = await api.documents.markReady(id);
      setDocuments(documents);
      const requiredReady = documents.filter((d) => d.required).every((d) => d.status === "ready");
      if (requiredReady) {
        await api.applications.advance("DOCUMENTS_READY").catch(() => {});
      }
    } finally {
      setBusyId(null);
    }
  };

  const requiredReady = documents ? documents.filter((d) => d.required).every((d) => d.status === "ready") : false;

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <div className="flex items-center gap-3">
        <FileText size={28} color="var(--color-primary)" aria-hidden="true" />
        <h1 className="text-2xl font-bold text-[var(--color-text)] sm:text-3xl">{t("documents.title")}</h1>
      </div>
      <p className="mt-2 text-[var(--color-text-secondary)]">
        {t(locked ? "documents.submitted.subtitle" : "documents.subtitle")}
      </p>

      {locked && (
        <div className="mt-4" role="status">
          <StatusBanner kind="success">{t("documents.submitted.banner")}</StatusBanner>
        </div>
      )}

      {!documents && <Spinner label={t("common.loading")} />}

      {documents && simpleMode && (
        <div className="mt-6 grid grid-cols-2 gap-3">
          {documents.map((doc) => {
            const Icon = iconForDocument(doc.id);
            const ready = doc.status === "ready";
            return (
              <button
                key={doc.id}
                type="button"
                disabled={ready || locked || busyId === doc.id}
                onClick={() => markReady(doc.id)}
                aria-pressed={ready}
                className={`touch-target relative flex flex-col items-center gap-2 rounded-2xl border-4 p-4 py-6 ${
                  ready
                    ? "border-[var(--color-success)] bg-[var(--color-success-bg)]"
                    : "border-[var(--color-border)] bg-[var(--color-surface)]"
                }`}
              >
                {ready && (
                  <CheckCircle2
                    size={22}
                    color="var(--color-success)"
                    className="absolute right-2 top-2"
                    aria-hidden="true"
                  />
                )}
                <Icon size={40} color={ready ? "var(--color-success)" : "var(--color-text-secondary)"} aria-hidden="true" />
                <span className="text-center text-sm font-bold text-[var(--color-text)]">
                  {t(shortLabelKey(doc.titleKey))}
                </span>
                {!doc.required && (
                  <span className="text-xs font-semibold text-[var(--color-text-secondary)]">
                    {t("documents.optional")}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {documents && !simpleMode && (
        <ul className="mt-6 flex flex-col gap-4">
          {documents.map((doc) => (
            <li key={doc.id} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span
                    className={`mb-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      doc.required
                        ? "bg-[var(--color-warning-bg)] text-[var(--color-warning)]"
                        : "bg-[var(--color-secondary)] text-[var(--color-text-secondary)]"
                    }`}
                  >
                    {doc.required ? t("documents.required") : t("documents.optional")}
                  </span>
                  <h2 className="text-lg font-bold text-[var(--color-text)]">{t(doc.titleKey)}</h2>
                  <p className="text-sm text-[var(--color-text-secondary)]">{t(doc.whyKey)}</p>
                </div>
              </div>
              <div className="mt-4">
                {doc.status === "ready" ? (
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-[var(--color-success)]">
                    <CheckCircle2 size={18} aria-hidden="true" />
                    {t("documents.ready")}
                  </span>
                ) : (
                  <Button
                    variant="secondary"
                    onClick={() => markReady(doc.id)}
                    disabled={locked || busyId === doc.id}
                  >
                    {t("documents.markReady")}
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Secondary helper, placed above the screen's one primary CTA and
          styled as a secondary action so it never competes with it. */}
      {documents && !simpleMode && !requiredReady && !locked && (
        <DocumentAssist documents={documents} onConfirm={markReady} busyId={busyId} />
      )}

      {documents && (
        <div className="mt-8">
          {locked ? (
            <Button size="lg" onClick={() => router.push("/track")}>
              {t("submitted.trackCta")}
            </Button>
          ) : (
            <Button size="lg" disabled={!requiredReady} onClick={() => router.push("/application")}>
              {t("onboarding.continue")}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

// Account-only: this screen reads or builds an application. The matching API
// routes reject unauthenticated calls independently — this wrapper just
// means the citizen lands on "Sign in to continue" instead of an error.
export default function DocumentsPage() {
  return (
    <RequireAuth>
      <DocumentsPageContent />
    </RequireAuth>
  );
}
