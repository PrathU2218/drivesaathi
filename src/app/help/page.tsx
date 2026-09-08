"use client";

import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { api } from "@/lib/api-client";
import { Spinner } from "@/components/ui/Spinner";
import type { FaqEntry } from "@/types";

const CATEGORIES: FaqEntry["category"][] = [
  "eligibility",
  "documents",
  "learners_licence",
  "driving_test",
  "fees",
  "appointments",
  "application_status",
];

export default function HelpPage() {
  const { t } = useI18n();
  const [faq, setFaq] = useState<FaqEntry[] | null>(null);
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    api.faq.list().then(({ faq }) => setFaq(faq));
  }, []);

  const filtered = useMemo(() => {
    if (!faq) return [];
    const q = query.trim().toLowerCase();
    if (!q) return faq;
    return faq.filter((entry) => t(entry.questionKey).toLowerCase().includes(q) || t(entry.answerKey).toLowerCase().includes(q));
  }, [faq, query, t]);

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-2xl font-bold text-[var(--color-text)] sm:text-3xl">{t("help.title")}</h1>

      <div className="relative mt-6">
        <Search
          size={18}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)]"
          aria-hidden="true"
        />
        <label htmlFor="faq-search" className="sr-only">
          {t("help.searchPlaceholder")}
        </label>
        <input
          id="faq-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("help.searchPlaceholder")}
          className="touch-target w-full rounded-lg border border-[var(--color-border)] bg-white py-2.5 pl-10 pr-3 text-base text-[var(--color-text)]"
        />
      </div>

      {!faq && <Spinner label={t("common.loading")} />}

      {faq && (
        <div className="mt-6 flex flex-col gap-8">
          {CATEGORIES.map((category) => {
            const entries = filtered.filter((f) => f.category === category);
            if (entries.length === 0) return null;
            return (
              <section key={category}>
                <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-[var(--color-text-secondary)]">
                  {t(`faq.category.${category}`)}
                </h2>
                <div className="flex flex-col gap-2">
                  {entries.map((entry) => {
                    const open = openId === entry.id;
                    return (
                      <div key={entry.id} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
                        <button
                          type="button"
                          aria-expanded={open}
                          onClick={() => setOpenId(open ? null : entry.id)}
                          className="touch-target flex w-full items-center justify-between px-4 py-3 text-left font-semibold text-[var(--color-text)]"
                        >
                          {t(entry.questionKey)}
                          <span aria-hidden="true" className="ml-3 text-[var(--color-text-secondary)]">
                            {open ? "−" : "+"}
                          </span>
                        </button>
                        {open && (
                          <p className="border-t border-[var(--color-border)] px-4 py-3 text-sm text-[var(--color-text-secondary)]">
                            {t(entry.answerKey)}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
          {filtered.length === 0 && (
            <p className="text-[var(--color-text-secondary)]">{t("common.error.generic")}</p>
          )}
        </div>
      )}

      <DemoResetControl />
    </div>
  );
}

// Demo-only affordance, deliberately quiet and at the very bottom: it is a
// reviewer convenience, not a citizen-facing action, so it never competes
// with a screen's primary CTA.
function DemoResetControl() {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function reset() {
    setBusy(true);
    try {
      await api.demo.reset();
      setDone(true);
    } catch {
      setDone(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-10 rounded-xl border border-dashed border-[var(--color-border)] p-4">
      <h2 className="text-base font-bold text-[var(--color-text)]">{t("demo.reset.title")}</h2>
      <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{t("demo.reset.body")}</p>
      <button
        type="button"
        onClick={reset}
        disabled={busy}
        className="touch-target mt-3 rounded-lg border border-[var(--color-border)] px-4 py-2 text-sm font-semibold text-[var(--color-text-secondary)]"
      >
        {busy ? t("common.saving") : t("demo.reset.cta")}
      </button>
      <p aria-live="polite" className="mt-2 text-sm text-[var(--color-success)]">
        {done ? t("demo.reset.done") : ""}
      </p>
    </section>
  );
}
