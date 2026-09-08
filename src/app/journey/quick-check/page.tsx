"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MessageSquareText, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { api } from "@/lib/api-client";
import { parseQuickCheck } from "@/lib/quickParse";
import { onEnterSubmitTextarea, onEnterAdvance } from "@/lib/keyboard";
import { Button } from "@/components/ui/Button";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { StepHeader } from "@/components/journey/StepHeader";
import type { VehicleType } from "@/types";

export default function QuickCheckPage() {
  const { t } = useI18n();
  const router = useRouter();

  const [states, setStates] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [checked, setChecked] = useState(false);
  const [vehicleType, setVehicleType] = useState<VehicleType | "">("");
  const [age, setAge] = useState("");
  const [state, setState] = useState("");
  const [detected, setDetected] = useState({ vehicleType: false, age: false, state: false });
  const [saving, setSaving] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [assisted, setAssisted] = useState({ vehicleType: false, age: false, state: false });

  useEffect(() => {
    api.rtos.states().then((r) => setStates(r.states));
  }, []);

  // The offline parser still runs first, on the server, and the model is
  // only asked to fill what it couldn't — so if the request fails, times
  // out, or no API key is configured, we fall back to parsing locally and
  // the screen behaves exactly as it did before this existed.
  const runCheck = async () => {
    if (!text.trim()) return;
    setParsing(true);
    let result = parseQuickCheck(text, states);
    let filledByAi = { vehicleType: false, age: false, state: false };
    try {
      const response = await api.intake.parse(text);
      result = response.result;
      filledByAi = response.assisted;
    } catch {
      // Keep the local result.
    } finally {
      setParsing(false);
    }
    setVehicleType(result.vehicleType ?? "");
    setAge(result.age ? String(result.age) : "");
    setState(result.state ?? "");
    setDetected({
      vehicleType: Boolean(result.vehicleType),
      age: Boolean(result.age),
      state: Boolean(result.state),
    });
    setAssisted(filledByAi);
    setChecked(true);
  };

  const numericAge = Number(age);
  const valid =
    Boolean(vehicleType) && age.trim().length > 0 && Number.isInteger(numericAge) && numericAge > 0 && numericAge < 120 && Boolean(state);

  const handleContinue = async () => {
    if (!valid) return;
    setSaving(true);
    try {
      await api.journey.patch({ vehicleType: vehicleType as VehicleType, age: numericAge, state });
      router.push("/journey/onboarding/location");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pb-10">
      <StepHeader current={1} total={5} backHref="/journey/select-service" />
      <div className="mx-auto max-w-2xl px-4 py-8">
        <div className="flex items-center gap-3">
          <MessageSquareText size={28} color="var(--color-primary)" aria-hidden="true" />
          <h1 className="text-2xl font-bold text-[var(--color-text)] sm:text-3xl">{t("quickCheck.title")}</h1>
        </div>
        <p className="mt-2 text-[var(--color-text-secondary)]">{t("quickCheck.subtitle")}</p>

        <div className="mt-4">
          <StatusBanner kind="warning">{t("quickCheck.honesty")}</StatusBanner>
        </div>

        <label htmlFor="quick-text" className="sr-only">
          {t("quickCheck.title")}
        </label>
        <textarea
          id="quick-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onEnterSubmitTextarea(runCheck)}
          placeholder={t("quickCheck.placeholder")}
          rows={3}
          className="mt-6 w-full rounded-xl border-2 border-[var(--color-border)] bg-white px-4 py-3 text-lg text-[var(--color-text)] focus:border-[var(--color-primary)]"
        />

        <div className="mt-4">
          <Button onClick={runCheck} disabled={!text.trim() || parsing}>
            <Sparkles size={18} aria-hidden="true" />
            {parsing ? t("quickCheck.parsing") : t("quickCheck.checkButton")}
          </Button>
        </div>

        {!checked && <p className="mt-6 text-sm text-[var(--color-text-secondary)]">{t("quickCheck.empty")}</p>}

        {checked && (
          <div className="mt-8 flex flex-col gap-5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
            <h2 className="font-bold text-[var(--color-text)]">{t("quickCheck.detectedTitle")}</h2>

            {/* Said plainly when a value came from the assistant rather than
                from plain pattern-matching, so the citizen knows which
                fields deserve a second look before continuing. */}
            {(assisted.vehicleType || assisted.age || assisted.state) && (
              <p aria-live="polite" className="text-sm text-[var(--color-text-secondary)]">
                {t("quickCheck.assisted")}
              </p>
            )}

            <QuickField
              label={t("quickCheck.field.vehicle")}
              wasDetected={detected.vehicleType}
              detectedLabel={t("quickCheck.detected")}
              notDetectedLabel={t("quickCheck.notDetected")}
            >
              <select
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value as VehicleType)}
                className="touch-target w-full rounded-lg border border-[var(--color-border)] bg-white px-3 py-2.5 text-base text-[var(--color-text)]"
              >
                <option value="">{t("quickCheck.selectVehicle")}</option>
                <option value="motorcycle">{t("onboarding.vehicle.motorcycle.title")}</option>
                <option value="car">{t("onboarding.vehicle.car.title")}</option>
                <option value="both">{t("onboarding.vehicle.both.title")}</option>
              </select>
            </QuickField>

            <QuickField
              label={t("quickCheck.field.age")}
              wasDetected={detected.age}
              detectedLabel={t("quickCheck.detected")}
              notDetectedLabel={t("quickCheck.notDetected")}
            >
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={119}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                onKeyDown={onEnterAdvance(handleContinue)}
                placeholder={t("onboarding.age.placeholder")}
                className="touch-target w-full rounded-lg border border-[var(--color-border)] bg-white px-3 py-2.5 text-base text-[var(--color-text)]"
              />
            </QuickField>

            <QuickField
              label={t("quickCheck.field.state")}
              wasDetected={detected.state}
              detectedLabel={t("quickCheck.detected")}
              notDetectedLabel={t("quickCheck.notDetected")}
            >
              <select
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="touch-target w-full rounded-lg border border-[var(--color-border)] bg-white px-3 py-2.5 text-base text-[var(--color-text)]"
              >
                <option value="">{t("quickCheck.selectState")}</option>
                {states.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </QuickField>

            <Button size="lg" onClick={handleContinue} disabled={!valid || saving}>
              {t("quickCheck.continue")}
            </Button>
          </div>
        )}

        <button
          type="button"
          onClick={() => router.push("/journey/onboarding/vehicle")}
          className="mt-6 text-sm font-semibold text-[var(--color-primary)] underline"
        >
          {t("quickCheck.useForm")}
        </button>
      </div>
    </div>
  );
}

function QuickField({
  label,
  wasDetected,
  detectedLabel,
  notDetectedLabel,
  children,
}: {
  label: string;
  wasDetected: boolean;
  detectedLabel: string;
  notDetectedLabel: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center gap-2">
        <span className="text-sm font-semibold text-[var(--color-text)]">{label}</span>
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
            wasDetected
              ? "bg-[var(--color-success-bg)] text-[var(--color-success)]"
              : "bg-[var(--color-warning-bg)] text-[var(--color-warning)]"
          }`}
        >
          {wasDetected ? detectedLabel : notDetectedLabel}
        </span>
      </div>
      {children}
    </div>
  );
}
