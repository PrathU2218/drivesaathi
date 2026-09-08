"use client";

import React from "react";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";

interface StickyActionBarProps {
  onBack?: () => void;
  onContinue: () => void;
  continueDisabled?: boolean;
  continueLabel?: string;
  showBack?: boolean;
}

// Sticky "Back | Continue" bar for journey screens. Uses padding-bottom on a
// spacer in the page so it never covers content, per the mobile-first spec.
export function StickyActionBar({
  onBack,
  onContinue,
  continueDisabled,
  continueLabel,
  showBack = true,
}: StickyActionBarProps) {
  const { t } = useI18n();
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="mx-auto flex max-w-2xl items-center gap-3">
        {showBack && onBack && (
          <Button variant="secondary" onClick={onBack} className="flex-1">
            {t("common.back")}
          </Button>
        )}
        <Button onClick={onContinue} disabled={continueDisabled} className="flex-[2]">
          {continueLabel ?? t("onboarding.continue")}
        </Button>
      </div>
    </div>
  );
}
