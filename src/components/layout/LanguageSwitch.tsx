"use client";

import React from "react";
import { useI18n } from "@/lib/i18n";

export function LanguageSwitch() {
  const { lang, setLang, t } = useI18n();
  return (
    <div
      role="group"
      aria-label={t("nav.language")}
      className="flex overflow-hidden rounded-lg border border-[var(--color-border)]"
    >
      {(["en", "hi"] as const).map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => setLang(code)}
          aria-pressed={lang === code}
          className={`touch-target px-3 py-2 text-sm font-semibold ${
            lang === code
              ? "bg-[var(--color-primary)] text-white"
              : "bg-transparent text-[var(--color-primary)] hover:bg-[var(--color-secondary)]"
          }`}
        >
          {code === "en" ? "EN" : "हिं"}
        </button>
      ))}
    </div>
  );
}
