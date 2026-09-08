"use client";

import { useState } from "react";
import { MessagesSquare } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/Button";
import { StatusBanner } from "@/components/ui/StatusBanner";
import type { DocumentItem } from "@/types";

interface Suggestion {
  documentId: string;
  matchedText: string;
  confidence: "likely" | "possible";
}

// Feature B's UI. Three deliberate choices:
//   - it never marks anything ready itself; it surfaces a "Mark as ready"
//     button that calls the same deterministic action as the checklist, so
//     the citizen's confirmation is what changes state
//   - it says "this could work — confirm before you travel", never "valid"
//   - when it can't help (no key, timeout, nothing matched) it says so and
//     the checklist below is unaffected
export function DocumentAssist({
  documents,
  onConfirm,
  busyId,
}: {
  documents: DocumentItem[];
  onConfirm: (id: string) => void;
  busyId: string | null;
}) {
  const { t } = useI18n();
  const [text, setText] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[] | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [busy, setBusy] = useState(false);

  async function run() {
    if (text.trim().length < 3) return;
    setBusy(true);
    setUnavailable(false);
    try {
      const res = await api.documents.assist(text);
      setSuggestions(res.suggestions);
      setUnavailable(!res.available);
    } catch {
      setSuggestions([]);
      setUnavailable(true);
    } finally {
      setBusy(false);
    }
  }

  const titleFor = (id: string) => documents.find((d) => d.id === id)?.titleKey ?? id;

  return (
    <section className="mt-8 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
      <h2 className="flex items-center gap-2 font-bold text-[var(--color-text)]">
        <MessagesSquare size={20} className="text-[var(--color-primary)]" aria-hidden="true" />
        {t("docAssist.title")}
      </h2>
      <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{t("docAssist.subtitle")}</p>

      <label htmlFor="doc-assist-text" className="sr-only">
        {t("docAssist.title")}
      </label>
      <textarea
        id="doc-assist-text"
        rows={3}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t("docAssist.placeholder")}
        className="mt-3 w-full rounded-lg border border-[var(--color-border)] bg-white px-3 py-2.5 text-base text-[var(--color-text)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
      />

      <div className="mt-3">
        <Button variant="secondary" onClick={run} disabled={busy || text.trim().length < 3}>
          {busy ? t("docAssist.working") : t("docAssist.cta")}
        </Button>
      </div>

      <div aria-live="polite" className="mt-4">
        {unavailable && <StatusBanner kind="warning">{t("docAssist.unavailable")}</StatusBanner>}

        {suggestions && suggestions.length === 0 && !unavailable && (
          <p className="text-sm text-[var(--color-text-secondary)]">{t("docAssist.noMatches")}</p>
        )}

        {suggestions && suggestions.length > 0 && (
          <>
            <ul className="flex flex-col gap-3">
              {suggestions.map((s) => (
                <li key={s.documentId} className="rounded-lg border border-[var(--color-border)] p-4">
                  <p className="font-semibold text-[var(--color-text)]">{t(titleFor(s.documentId))}</p>
                  <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                    {t(s.confidence === "likely" ? "docAssist.likely" : "docAssist.possible")}
                    {s.matchedText ? ` — ${s.matchedText}` : ""}
                  </p>
                  <button
                    type="button"
                    disabled={busyId === s.documentId}
                    onClick={() => onConfirm(s.documentId)}
                    className="touch-target mt-2 text-sm font-semibold text-[var(--color-primary)] underline"
                  >
                    {t("documents.markReady")}
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-[var(--color-text-secondary)]">{t("docAssist.disclaimer")}</p>
          </>
        )}
      </div>
    </section>
  );
}
