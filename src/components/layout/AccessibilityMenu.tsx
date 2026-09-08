"use client";

import React, { useState } from "react";
import { Accessibility, Volume2, VolumeX } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useAccessibility } from "@/lib/state/accessibility";
import { useReadAloud } from "@/lib/state/useReadAloud";

export function AccessibilityMenu() {
  const { t } = useI18n();
  const {
    textScale,
    setTextScale,
    highContrast,
    setHighContrast,
    reducedMotion,
    setReducedMotion,
    simpleMode,
    setSimpleMode,
  } = useAccessibility();
  const { isSupported, isSpeaking, play, stop } = useReadAloud();
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        className="touch-target flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-[var(--color-primary)] hover:bg-[var(--color-secondary)]"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((v) => !v)}
      >
        <Accessibility size={20} aria-hidden="true" />
        <span className="hidden sm:inline">{t("nav.accessibility")}</span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-72 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-lg"
        >
          <fieldset className="mb-4">
            <legend className="mb-2 text-sm font-semibold text-[var(--color-text)]">
              {t("a11y.textSize")}
            </legend>
            <div className="flex gap-2" role="radiogroup" aria-label={t("a11y.textSize")}>
              {(["sm", "base", "lg"] as const).map((scale) => (
                <button
                  key={scale}
                  type="button"
                  role="radio"
                  aria-checked={textScale === scale}
                  onClick={() => setTextScale(scale)}
                  className={`touch-target flex-1 rounded-lg border-2 py-2 text-sm font-semibold ${
                    textScale === scale
                      ? "border-[var(--color-primary)] bg-[var(--color-secondary)]"
                      : "border-[var(--color-border)]"
                  }`}
                >
                  {scale === "sm" ? "A−" : scale === "base" ? "A" : "A+"}
                </button>
              ))}
            </div>
          </fieldset>

          <ToggleRow
            label={t("a11y.highContrast")}
            checked={highContrast}
            onChange={setHighContrast}
          />
          <ToggleRow
            label={t("a11y.reducedMotion")}
            checked={reducedMotion}
            onChange={setReducedMotion}
          />
          <div className="mb-1 mt-3 border-t border-[var(--color-border)] pt-3">
            <ToggleRow
              label={t("a11y.simpleMode")}
              checked={simpleMode}
              onChange={setSimpleMode}
            />
            <p className="mb-2 text-xs text-[var(--color-text-secondary)]">{t("a11y.simpleMode.hint")}</p>
          </div>

          {isSupported && (
            <button
              type="button"
              onClick={isSpeaking ? stop : play}
              className="touch-target mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--color-primary)] py-2.5 text-sm font-semibold text-white"
            >
              {isSpeaking ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
              {isSpeaking ? t("a11y.stop") : t("a11y.listen")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="mb-2 flex items-center justify-between py-1">
      <span className="text-sm text-[var(--color-text)]">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`touch-target relative h-7 w-12 rounded-full transition-colors ${
          checked ? "bg-[var(--color-primary)]" : "bg-[var(--color-border)]"
        }`}
      >
        <span
          className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-transform ${
            checked ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </button>
    </div>
  );
}
