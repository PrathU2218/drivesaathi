"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/state/auth";
import { Spinner } from "@/components/ui/Spinner";

// Client-side gate for the pages that build or read an application. It is a
// convenience, not the security boundary — every one of those API routes
// independently returns 401 for an unauthenticated caller (see
// lib/currentApplication.ts). This just means the citizen sees "Sign in to
// continue" instead of a page that fails to load.
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useI18n();

  useEffect(() => {
    if (!loading && !user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [loading, user, router, pathname]);

  if (loading || !user) {
    return (
      <div className="mx-auto flex min-h-[50vh] max-w-2xl items-center justify-center px-4" aria-live="polite">
        <Spinner label={t("auth.checking")} />
      </div>
    );
  }

  return <>{children}</>;
}
