"use client";

import Link from "next/link";
import { Lightbulb } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { contextualTopicFor } from "@/lib/roadSafety";
import type { Application } from "@/types";

// One relevant safety topic, chosen from the application's own state — this
// is what keeps the road-safety content part of the guided journey rather
// than a separate brochure. Secondary by design: a quiet link, never a
// second primary CTA competing with the screen's real next action.
export function SafetyTipCard({ application }: { application: Application }) {
  const { t } = useI18n();
  const topic = contextualTopicFor(application);
  if (!topic) return null;

  return (
    <aside
      aria-labelledby="safety-tip-heading"
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
    >
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[var(--color-text-secondary)]">
        <Lightbulb size={14} aria-hidden="true" />
        {t("safety.tip.label")}
      </p>
      <h2 id="safety-tip-heading" className="mt-1 font-bold text-[var(--color-text)]">
        {t(topic.titleKey)}
      </h2>
      <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{t(topic.doKeys[0])}</p>
      <Link
        href="/road-safety"
        className="touch-target mt-2 inline-block text-sm font-semibold text-[var(--color-primary)] underline"
      >
        {t("safety.tip.cta")}
      </Link>
    </aside>
  );
}
