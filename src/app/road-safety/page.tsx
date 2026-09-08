"use client";

import { useState } from "react";
import { AlertTriangle, ChevronDown, Gauge, Signpost, ShieldCheck, ArrowRightLeft, Check, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { ROAD_SAFETY_TOPICS, type RoadSafetyTopic } from "@/lib/roadSafety";

const ICONS: Record<RoadSafetyTopic["icon"], React.ElementType> = {
  signs: Signpost,
  helmet: ShieldCheck,
  seatbelt: ShieldCheck,
  gauge: Gauge,
  overtake: ArrowRightLeft,
  alert: AlertTriangle,
};

// Open by default on desktop-sized content? No — every panel starts closed so
// the page opens as a short, scannable list of six headings rather than a
// wall of text. Buttons + aria-expanded + a controlled region id, so this
// works with a keyboard and a screen reader.
export default function RoadSafetyPage() {
  const { t } = useI18n();
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-2xl font-bold text-[var(--color-text)] sm:text-3xl">{t("safety.title")}</h1>
      <p className="mt-2 text-[var(--color-text-secondary)]">{t("safety.subtitle")}</p>
      <p className="mt-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-secondary)] px-3 py-2 text-sm text-[var(--color-text-secondary)]">
        {t("safety.disclaimer")}
      </p>

      <ul className="mt-6 flex flex-col gap-3">
        {ROAD_SAFETY_TOPICS.map((topic) => {
          const Icon = ICONS[topic.icon];
          const open = openId === topic.id;
          const panelId = `safety-panel-${topic.id}`;
          const buttonId = `safety-button-${topic.id}`;
          return (
            <li
              key={topic.id}
              className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]"
            >
              <h2>
                <button
                  id={buttonId}
                  type="button"
                  aria-expanded={open}
                  aria-controls={panelId}
                  onClick={() => setOpenId(open ? null : topic.id)}
                  className="touch-target flex w-full items-center gap-3 p-4 text-left"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--color-secondary)]">
                    <Icon size={20} className="text-[var(--color-primary)]" aria-hidden="true" />
                  </span>
                  <span className="flex-1">
                    <span className="block text-base font-bold text-[var(--color-text)]">{t(topic.titleKey)}</span>
                    <span className="block text-sm text-[var(--color-text-secondary)]">{t(topic.summaryKey)}</span>
                  </span>
                  <ChevronDown
                    size={20}
                    aria-hidden="true"
                    className={`shrink-0 text-[var(--color-text-secondary)] transition-transform motion-reduce:transition-none ${
                      open ? "rotate-180" : ""
                    }`}
                  />
                </button>
              </h2>

              {open && (
                <div id={panelId} role="region" aria-labelledby={buttonId} className="border-t border-[var(--color-border)] p-4">
                  <h3 className="text-sm font-bold uppercase tracking-wide text-[var(--color-success)]">
                    {t("safety.do")}
                  </h3>
                  <ul className="mt-2 flex flex-col gap-2">
                    {topic.doKeys.map((key) => (
                      <li key={key} className="flex items-start gap-2 text-[var(--color-text)]">
                        <Check size={18} className="mt-0.5 shrink-0 text-[var(--color-success)]" aria-hidden="true" />
                        <span>{t(key)}</span>
                      </li>
                    ))}
                  </ul>

                  <h3 className="mt-4 text-sm font-bold uppercase tracking-wide text-[var(--color-error)]">
                    {t("safety.dont")}
                  </h3>
                  <ul className="mt-2 flex flex-col gap-2">
                    {topic.dontKeys.map((key) => (
                      <li key={key} className="flex items-start gap-2 text-[var(--color-text)]">
                        <X size={18} className="mt-0.5 shrink-0 text-[var(--color-error)]" aria-hidden="true" />
                        <span>{t(key)}</span>
                      </li>
                    ))}
                  </ul>

                  <p className="mt-4 rounded-lg bg-[var(--color-secondary)] p-3 text-sm text-[var(--color-text-secondary)]">
                    {t(topic.whyKey)}
                  </p>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
