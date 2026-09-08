"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MapPin } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { api } from "@/lib/api-client";
import { SelectableCard } from "@/components/ui/Card";
import { StepHeader } from "@/components/journey/StepHeader";
import { StickyActionBar } from "@/components/journey/StickyActionBar";
import type { Rto } from "@/types";

function LocationPageContent() {
  const { t } = useI18n();
  const router = useRouter();

  const [states, setStates] = useState<string[]>([]);
  const [districts, setDistricts] = useState<string[]>([]);
  const [rtos, setRtos] = useState<Rto[]>([]);

  const [state, setState] = useState<string | null>(null);
  const [district, setDistrict] = useState<string | null>(null);
  const [rtoId, setRtoId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.rtos.states().then((r) => setStates(r.states));
    api.journey.get().then(({ profile }) => {
      if (profile?.state) setState(profile.state);
      if (profile?.district) setDistrict(profile.district);
      if (profile?.rtoId) setRtoId(profile.rtoId);
    });
  }, []);

  useEffect(() => {
    if (state) {
      api.rtos.districts(state).then((r) => setDistricts(r.districts));
    } else {
      setDistricts([]);
    }
  }, [state]);

  useEffect(() => {
    if (state && district) {
      api.rtos.list(state, district).then((r) => setRtos(r.rtos));
    } else {
      setRtos([]);
    }
  }, [state, district]);

  useEffect(() => {
    if (query.trim().length < 2) return;
    const handle = setTimeout(() => {
      api.rtos.search(query).then((r) => setRtos(r.rtos));
    }, 250);
    return () => clearTimeout(handle);
  }, [query]);

  const handleContinue = async () => {
    if (!state || !district || !rtoId) return;
    setSaving(true);
    try {
      await api.journey.patch({ state, district, rtoId });
      router.push("/journey/onboarding/age");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pb-28">
      <StepHeader current={3} total={5} backHref="/journey/onboarding/vehicle" />
      <div className="mx-auto max-w-2xl px-4 py-8">
        <h1 className="text-2xl font-bold text-[var(--color-text)] sm:text-3xl">
          {t("onboarding.location.title")}
        </h1>

        <label className="mt-6 block text-sm font-semibold text-[var(--color-text)]" htmlFor="rto-search">
          {t("onboarding.location.search")}
        </label>
        <div className="relative mt-2">
          <MapPin
            size={18}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)]"
            aria-hidden="true"
          />
          <input
            id="rto-search"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("onboarding.location.search")}
            className="touch-target w-full rounded-lg border border-[var(--color-border)] bg-white py-2.5 pl-10 pr-3 text-base text-[var(--color-text)]"
          />
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-semibold text-[var(--color-text)]" htmlFor="state-select">
              {t("onboarding.location.state")}
            </label>
            <select
              id="state-select"
              value={state ?? ""}
              onChange={(e) => {
                setState(e.target.value || null);
                setDistrict(null);
                setRtoId(null);
              }}
              className="touch-target w-full rounded-lg border border-[var(--color-border)] bg-white px-3 py-2.5 text-base text-[var(--color-text)]"
            >
              <option value="">{t("onboarding.location.selectState")}</option>
              {states.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-[var(--color-text)]" htmlFor="district-select">
              {t("onboarding.location.district")}
            </label>
            <select
              id="district-select"
              value={district ?? ""}
              disabled={!state}
              onChange={(e) => {
                setDistrict(e.target.value || null);
                setRtoId(null);
              }}
              className="touch-target w-full rounded-lg border border-[var(--color-border)] bg-white px-3 py-2.5 text-base text-[var(--color-text)] disabled:opacity-50"
            >
              <option value="">{t("onboarding.location.selectDistrict")}</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        {rtos.length > 0 && (
          <div className="mt-6">
            <span className="mb-2 block text-sm font-semibold text-[var(--color-text)]">
              {t("onboarding.location.rto")}
            </span>
            <div className="flex flex-col gap-3">
              {rtos.map((r) => (
                <SelectableCard
                  key={r.id}
                  selected={rtoId === r.id}
                  onClick={() => {
                    setRtoId(r.id);
                    if (!state) setState(r.state);
                    if (!district) setDistrict(r.district);
                  }}
                >
                  <span className="block font-semibold text-[var(--color-text)]">{r.name}</span>
                  <span className="block text-sm text-[var(--color-text-secondary)]">
                    {r.district}, {r.state}
                  </span>
                </SelectableCard>
              ))}
            </div>
          </div>
        )}
      </div>
      <StickyActionBar
        onBack={() => router.push("/journey/onboarding/vehicle")}
        onContinue={handleContinue}
        continueDisabled={!state || !district || !rtoId || saving}
      />
    </div>
  );
}

// Account-only: this screen reads or builds an application. The matching API
// routes reject unauthenticated calls independently — this wrapper just
// means the citizen lands on "Sign in to continue" instead of an error.
export default function LocationPage() {
  return (
    <RequireAuth>
      <LocationPageContent />
    </RequireAuth>
  );
}
