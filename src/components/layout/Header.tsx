"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { Logo } from "@/components/layout/Logo";
import { LanguageSwitch } from "@/components/layout/LanguageSwitch";
import { AccessibilityMenu } from "@/components/layout/AccessibilityMenu";
import { useAuth } from "@/lib/state/auth";

const NAV_ITEMS = [
  { href: "/", key: "nav.home" },
  { href: "/journey/route-view", key: "nav.myJourney" },
  { href: "/documents", key: "nav.documents" },
  { href: "/application", key: "nav.application" },
  { href: "/track", key: "nav.track" },
  { href: "/road-safety", key: "nav.roadSafety" },
  { href: "/help", key: "nav.help" },
] as const;

export function Header() {
  const { t } = useI18n();
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--color-border)] bg-[var(--color-surface)]">
      <a href="#main-content" className="skip-link">
        {t("nav.skipToContent")}
      </a>
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Logo />

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={pathname === item.href ? "page" : undefined}
              className={`touch-target rounded-lg px-3 py-2 text-sm font-medium ${
                pathname === item.href
                  ? "bg-[var(--color-secondary)] text-[var(--color-primary)]"
                  : "text-[var(--color-text)] hover:bg-[var(--color-secondary)]"
              }`}
            >
              {t(item.key)}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <div className="hidden sm:block">
            <LanguageSwitch />
          </div>
          {!loading && (
            <div className="hidden sm:block">
              {user ? (
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="touch-target rounded-lg px-3 py-2 text-sm font-medium text-[var(--color-text-secondary)] underline"
                >
                  {t("auth.signOut")}
                </button>
              ) : (
                <Link
                  href="/login"
                  className="touch-target rounded-lg px-3 py-2 text-sm font-semibold text-[var(--color-primary)]"
                >
                  {t("auth.signIn.cta")}
                </Link>
              )}
            </div>
          )}
          <AccessibilityMenu />
          <button
            type="button"
            className="touch-target rounded-lg p-2 text-[var(--color-primary)] lg:hidden"
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? t("common.close") : "Menu"}
            onClick={() => setMobileOpen((v) => !v)}
          >
            {mobileOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Primary mobile"
          className="border-t border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 lg:hidden"
        >
          <div className="mb-3 sm:hidden">
            <LanguageSwitch />
          </div>
          <ul className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="touch-target block rounded-lg px-3 py-2.5 text-base font-medium text-[var(--color-text)] hover:bg-[var(--color-secondary)]"
                >
                  {t(item.key)}
                </Link>
              </li>
            ))}
          </ul>
          {!loading && (
            <div className="mt-3 border-t border-[var(--color-border)] pt-3">
              {user ? (
                <>
                  <p className="px-3 pb-2 text-sm text-[var(--color-text-secondary)]">
                    {t("auth.signedInAs", { name: user.name })}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      void logout();
                    }}
                    className="touch-target block w-full rounded-lg px-3 py-2.5 text-left text-base font-medium text-[var(--color-text-secondary)] underline"
                  >
                    {t("auth.signOut")}
                  </button>
                </>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="touch-target block rounded-lg px-3 py-2.5 text-base font-semibold text-[var(--color-primary)]"
                >
                  {t("auth.signIn.cta")}
                </Link>
              )}
            </div>
          )}
        </nav>
      )}
    </header>
  );
}
