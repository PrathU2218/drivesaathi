"use client";

import Link from "next/link";
import { ChevronLeft, HelpCircle } from "lucide-react";
import { useI18n } from "@/lib/i18n";

interface StepHeaderProps {
  current: number;
  total: number;
  backHref: string;
  helpHref?: string;
}

// "Back · Step X of Y · Help" per the mobile-first journey-screen spec.
export function StepHeader({ current, total, backHref, helpHref = "/help" }: StepHeaderProps) {
  const { t } = useI18n();
  return (
    <div className="flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3">
      <Link
        href={backHref}
        className="touch-target flex items-center gap-1 text-sm font-medium text-[var(--color-primary)]"
      >
        <ChevronLeft size={18} aria-hidden="true" />
        {t("onboarding.back")}
      </Link>
      <span className="text-sm font-medium text-[var(--color-text-secondary)]">
        {t("onboarding.step", { current, total })}
      </span>
      <Link
        href={helpHref}
        className="touch-target flex items-center gap-1 text-sm font-medium text-[var(--color-primary)]"
      >
        <HelpCircle size={18} aria-hidden="true" />
        {t("onboarding.help")}
      </Link>
    </div>
  );
}
