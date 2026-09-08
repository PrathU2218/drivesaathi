"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/state/auth";
import { Button } from "@/components/ui/Button";
import { StatusBanner } from "@/components/ui/StatusBanner";

type Mode = "login" | "signup";

function LoginForm() {
  const { t } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const { refresh } = useAuth();

  const nextPath = params.get("next") || "/journey/select-service";
  const [mode, setMode] = useState<Mode>(params.get("mode") === "signup" ? "signup" : "login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "signup" ? { action: "signup", name, email, password } : { action: "login", email, password }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error ?? t("auth.error.generic"));
        return;
      }
      await refresh();
      // §2E — an anonymous eligibility check that's about to be orphaned gets
      // an explicit decision from the citizen before we go anywhere.
      if (data.pendingClaim) {
        router.push(`/auth/continue?next=${encodeURIComponent(nextPath)}`);
      } else {
        router.push(nextPath);
      }
    } catch {
      setError(t("auth.error.generic"));
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    "mt-1 w-full rounded-lg border border-[var(--color-border)] bg-white px-3 py-2.5 text-base text-[var(--color-text)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]";

  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <h1 className="text-2xl font-bold text-[var(--color-text)]">
        {mode === "login" ? t("auth.signIn.title") : t("auth.signUp.title")}
      </h1>
      <p className="mt-2 text-[var(--color-text-secondary)]">{t("auth.subtitle")}</p>

      <p className="mt-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-secondary)] px-3 py-2 text-sm text-[var(--color-text-secondary)]">
        {t("auth.demoNotice")}
      </p>

      {error && (
        <div className="mt-4">
          <StatusBanner kind="error">{error}</StatusBanner>
        </div>
      )}

      <div className="mt-6 flex flex-col gap-4">
        {mode === "signup" && (
          <div>
            <label htmlFor="auth-name" className="text-sm font-semibold text-[var(--color-text)]">
              {t("auth.field.name")}
            </label>
            <input
              id="auth-name"
              className={inputClass}
              value={name}
              autoComplete="name"
              onChange={(e) => setName(e.target.value)}
            />
          </div>
        )}
        <div>
          <label htmlFor="auth-email" className="text-sm font-semibold text-[var(--color-text)]">
            {t("auth.field.email")}
          </label>
          <input
            id="auth-email"
            type="email"
            inputMode="email"
            className={inputClass}
            value={email}
            autoComplete="email"
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="auth-password" className="text-sm font-semibold text-[var(--color-text)]">
            {t("auth.field.password")}
          </label>
          <input
            id="auth-password"
            type="password"
            className={inputClass}
            value={password}
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            onChange={(e) => setPassword(e.target.value)}
          />
          {mode === "signup" && (
            <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{t("auth.field.passwordHint")}</p>
          )}
        </div>

        <Button onClick={submit} disabled={busy} size="lg">
          {busy ? t("auth.working") : mode === "login" ? t("auth.signIn.cta") : t("auth.signUp.cta")}
        </Button>

        <button
          type="button"
          onClick={() => {
            setMode(mode === "login" ? "signup" : "login");
            setError(null);
          }}
          className="touch-target text-center text-base font-semibold text-[var(--color-primary)] underline"
        >
          {mode === "login" ? t("auth.switchToSignUp") : t("auth.switchToSignIn")}
        </button>

        <Link href="/" className="touch-target text-center text-sm text-[var(--color-text-secondary)] underline">
          {t("auth.backHome")}
        </Link>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
