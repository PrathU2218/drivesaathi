"use client";

import { useRouter } from "next/navigation";
import { ArrowRight, AlertTriangle } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";
import type { NextAction } from "@/lib/nextAction";

// The one reusable "what happens next" card — used on the journey timeline,
// tracker, and confirmation screens. Deliberately plain: one heading, one
// short explanation, one dominant CTA. No gradients, no glassmorphism —
// this is meant to read as a trustworthy public-service prompt, not a
// marketing card.
export function NextActionCard({ nextAction }: { nextAction: NextAction }) {
  const { t } = useI18n();
  const router = useRouter();

  return (
    <div
      className={`rounded-xl border-2 p-5 ${
        nextAction.blocked
          ? "border-[var(--color-warning)] bg-[var(--color-warning-bg)]"
          : "border-[var(--color-primary)] bg-[var(--color-secondary)]"
      }`}
    >
      <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-text-secondary)]">
        {t("nextAction.label")}
      </p>
      <h2 className="mt-1 text-xl font-bold text-[var(--color-text)]">{t(nextAction.titleKey)}</h2>
      <p className="mt-1 text-[var(--color-text-secondary)]">{t(nextAction.messageKey)}</p>

      {nextAction.blocked && nextAction.reasonKey && (
        <p className="mt-3 flex items-start gap-2 text-sm font-medium text-[var(--color-warning)]">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          {t(nextAction.reasonKey)}
        </p>
      )}

      <div className="mt-4">
        <Button onClick={() => router.push(nextAction.route)}>
          {t(nextAction.ctaKey)}
          <ArrowRight size={16} aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
