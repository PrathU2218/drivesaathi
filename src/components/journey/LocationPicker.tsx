"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { api } from "@/lib/api-client";
import type { Rto } from "@/types";

interface LocationValue {
  state: string;
  district: string;
  rtoId: string;
}

interface LocationPickerProps {
  value: LocationValue;
  onChange: (next: LocationValue) => void;
}

// A compact cascading state -> district -> RTO selector. Used inline on the
// application form's licence step so location can actually be set/changed
// there, not just displayed — see the fuller card-based picker in
// /journey/onboarding/location for the first-time onboarding flow.
export function LocationPicker({ value, onChange }: LocationPickerProps) {
  const { t } = useI18n();
  const [states, setStates] = useState<string[]>([]);
  const [districts, setDistricts] = useState<string[]>([]);
  const [rtos, setRtos] = useState<Rto[]>([]);

  useEffect(() => {
    api.rtos.states().then((r) => setStates(r.states));
  }, []);

  useEffect(() => {
    if (value.state) {
      api.rtos.districts(value.state).then((r) => setDistricts(r.districts));
    } else {
      setDistricts([]);
    }
  }, [value.state]);

  useEffect(() => {
    if (value.state && value.district) {
      api.rtos.list(value.state, value.district).then((r) => setRtos(r.rtos));
    } else {
      setRtos([]);
    }
  }, [value.state, value.district]);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-sm font-semibold text-[var(--color-text)]">
            {t("onboarding.location.state")}
          </label>
          <select
            value={value.state}
            onChange={(e) => onChange({ state: e.target.value, district: "", rtoId: "" })}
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
          <label className="mb-1.5 block text-sm font-semibold text-[var(--color-text)]">
            {t("onboarding.location.district")}
          </label>
          <select
            value={value.district}
            disabled={!value.state}
            onChange={(e) => onChange({ state: value.state, district: e.target.value, rtoId: "" })}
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
        <div>
          <label className="mb-1.5 block text-sm font-semibold text-[var(--color-text)]">
            {t("onboarding.location.rto")}
          </label>
          <select
            value={value.rtoId}
            onChange={(e) => onChange({ state: value.state, district: value.district, rtoId: e.target.value })}
            className="touch-target w-full rounded-lg border border-[var(--color-border)] bg-white px-3 py-2.5 text-base text-[var(--color-text)]"
          >
            <option value="">{t("onboarding.location.selectRto")}</option>
            {rtos.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
