"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n";

// Original mark: a road curving toward a destination pin — no external
// assets, no third-party or government branding.
export function Logo() {
  return (
    <Link href="/" className="touch-target flex items-center gap-2" aria-label="DriveSaathi home">
      <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="var(--color-primary)" />
        <path
          d="M6 23c4-1 5-5 9-6s7 2 11-2"
          stroke="var(--color-saffron)"
          strokeWidth="2.5"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="24" cy="13" r="2.5" fill="white" />
      </svg>
      <LogoWordmark />
    </Link>
  );
}

function LogoWordmark() {
  const { t } = useI18n();
  return (
    <span className="text-lg font-bold tracking-tight text-[var(--color-primary)]">
      {t("brand.name")}
    </span>
  );
}
