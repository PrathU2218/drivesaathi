"use client";

import Link from "next/link";
import { CheckCircle2, FileCheck2, LayoutGrid, ListChecks } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useAccessibility } from "@/lib/state/accessibility";
import { Button } from "@/components/ui/Button";
import { HeroJourney } from "@/components/illustrations/HeroJourney";

export default function HomePage() {
  const { t } = useI18n();
  const { simpleMode, setSimpleMode } = useAccessibility();

  const values = [
    { icon: ListChecks, titleKey: "home.value1.title", bodyKey: "home.value1.body" },
    { icon: FileCheck2, titleKey: "home.value2.title", bodyKey: "home.value2.body" },
    { icon: CheckCircle2, titleKey: "home.value3.title", bodyKey: "home.value3.body" },
  ];

  const steps = [
    "home.how.step1",
    "home.how.step2",
    "home.how.step3",
    "home.how.step4",
    "home.how.step5",
  ];

  return (
    <div>
      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 pt-10 pb-14 sm:pt-16">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <span className="inline-block rounded-full bg-[var(--color-secondary)] px-3 py-1 text-xs font-semibold text-[var(--color-text-secondary)]">
              {t("brand.demoData")}
            </span>
            <button
              type="button"
              onClick={() => setSimpleMode(!simpleMode)}
              aria-pressed={simpleMode}
              className={`touch-target ml-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                simpleMode
                  ? "bg-[var(--color-primary)] text-white"
                  : "border border-[var(--color-border)] bg-white text-[var(--color-text-secondary)]"
              }`}
            >
              <LayoutGrid size={14} aria-hidden="true" />
              {simpleMode ? t("a11y.simpleMode.bannerOn") : t("a11y.simpleMode.bannerOff")}
            </button>
            <h1 className="mt-4 text-4xl font-extrabold leading-tight text-[var(--color-text)] sm:text-5xl">
              {t("home.hero.title")}
            </h1>
            <p className="mt-4 max-w-md text-lg text-[var(--color-text-secondary)]">
              {t("home.hero.subtitle")}
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/journey/select-service">
                <Button size="lg" className="w-full sm:w-auto">
                  {t("home.hero.cta.primary")}
                </Button>
              </Link>
              <Link href="#how-it-works">
                <Button variant="secondary" size="lg" className="w-full sm:w-auto">
                  {t("home.hero.cta.secondary")}
                </Button>
              </Link>
            </div>
          </div>
          <div className="mx-auto w-full max-w-md">
            <HeroJourney />
          </div>
        </div>
      </section>

      {/* Value props */}
      <section className="border-t border-[var(--color-border)] bg-[var(--color-surface)] py-14">
        <div className="mx-auto max-w-6xl px-4">
          <div className="grid gap-6 sm:grid-cols-3">
            {values.map(({ icon: Icon, titleKey, bodyKey }) => (
              <div key={titleKey} className="rounded-xl border border-[var(--color-border)] p-6">
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--color-secondary)]">
                  <Icon size={22} color="var(--color-primary)" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-bold text-[var(--color-text)]">{t(titleKey)}</h3>
                <p className="mt-1 text-[var(--color-text-secondary)]">{t(bodyKey)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="py-14">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-2xl font-bold text-[var(--color-text)] sm:text-3xl">
            {t("home.how.title")}
          </h2>
          <ol className="mt-8 grid gap-4 sm:grid-cols-5">
            {steps.map((key, i) => (
              <li key={key} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                <span className="mb-2 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-primary)] text-sm font-bold text-white">
                  {i + 1}
                </span>
                <p className="text-sm font-medium text-[var(--color-text)]">{t(key)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}
