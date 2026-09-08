"use client";

import { useI18n } from "@/lib/i18n";

export function Footer() {
  const { t } = useI18n();
  return (
    <footer className="border-t border-[var(--color-border)] bg-[var(--color-secondary)]">
      <div className="mx-auto max-w-6xl px-4 py-8">
        <p className="text-sm font-semibold text-[var(--color-text)]">{t("brand.demoData")}</p>
        <p className="mt-2 max-w-2xl text-sm text-[var(--color-text-secondary)]">
          {t("brand.disclaimer")}
        </p>
      </div>
    </footer>
  );
}
