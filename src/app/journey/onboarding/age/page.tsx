"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { api } from "@/lib/api-client";
import { onEnterAdvance } from "@/lib/keyboard";
import { StepHeader } from "@/components/journey/StepHeader";
import { StickyActionBar } from "@/components/journey/StickyActionBar";

function AgePageContent() {
  const { t } = useI18n();
  const router = useRouter();
  const [age, setAge] = useState<string>("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.journey.get().then(({ profile }) => {
      if (profile?.age) setAge(String(profile.age));
      if (!profile?.vehicleType) router.replace("/journey/onboarding/vehicle");
      else if (!profile?.rtoId) router.replace("/journey/onboarding/location");
    });
  }, [router]);

  const numericAge = Number(age);
  const valid = age.trim().length > 0 && Number.isInteger(numericAge) && numericAge > 0 && numericAge < 120;

  const handleContinue = async () => {
    if (!valid) return;
    setSaving(true);
    try {
      await api.journey.patch({ age: numericAge });
      await api.applications.advance("PROFILE_COMPLETE");
      router.push("/journey/eligibility");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pb-28">
      <StepHeader current={4} total={5} backHref="/journey/onboarding/location" />
      <div className="mx-auto max-w-2xl px-4 py-8">
        <h1 className="text-2xl font-bold text-[var(--color-text)] sm:text-3xl">{t("onboarding.age.title")}</h1>
        <p className="mt-2 text-[var(--color-text-secondary)]">{t("onboarding.age.why")}</p>

        <label htmlFor="age-input" className="sr-only">
          {t("onboarding.age.title")}
        </label>
        <input
          id="age-input"
          type="number"
          inputMode="numeric"
          min={1}
          max={119}
          value={age}
          onChange={(e) => setAge(e.target.value)}
          onKeyDown={onEnterAdvance(handleContinue)}
          placeholder={t("onboarding.age.placeholder")}
          className="touch-target mt-6 w-40 rounded-xl border-2 border-[var(--color-border)] bg-white px-4 py-3 text-3xl font-bold text-[var(--color-text)] focus:border-[var(--color-primary)]"
        />
      </div>
      <StickyActionBar
        onBack={() => router.push("/journey/onboarding/location")}
        onContinue={handleContinue}
        continueDisabled={!valid || saving}
      />
    </div>
  );
}

// Account-only: this screen reads or builds an application. The matching API
// routes reject unauthenticated calls independently — this wrapper just
// means the citizen lands on "Sign in to continue" instead of an error.
export default function AgePage() {
  return (
    <RequireAuth>
      <AgePageContent />
    </RequireAuth>
  );
}
