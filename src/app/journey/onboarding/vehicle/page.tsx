"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bike, Car, Layers } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { useAccessibility } from "@/lib/state/accessibility";
import { api } from "@/lib/api-client";
import { SelectableCard } from "@/components/ui/Card";
import { StepHeader } from "@/components/journey/StepHeader";
import { StickyActionBar } from "@/components/journey/StickyActionBar";
import type { VehicleType } from "@/types";

const OPTIONS: { value: VehicleType; icon: typeof Bike; titleKey: string; bodyKey: string }[] = [
  { value: "motorcycle", icon: Bike, titleKey: "onboarding.vehicle.motorcycle.title", bodyKey: "onboarding.vehicle.motorcycle.body" },
  { value: "car", icon: Car, titleKey: "onboarding.vehicle.car.title", bodyKey: "onboarding.vehicle.car.body" },
  { value: "both", icon: Layers, titleKey: "onboarding.vehicle.both.title", bodyKey: "onboarding.vehicle.both.body" },
];

function VehiclePageContent() {
  const { t } = useI18n();
  const { simpleMode } = useAccessibility();
  const router = useRouter();
  const [selected, setSelected] = useState<VehicleType | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.journey.get().then(({ profile }) => {
      if (profile?.vehicleType) setSelected(profile.vehicleType);
    });
  }, []);

  const handleContinue = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await api.journey.patch({ vehicleType: selected });
      router.push("/journey/onboarding/location");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pb-28">
      <StepHeader current={2} total={5} backHref="/journey/select-service" />
      <div className="mx-auto max-w-2xl px-4 py-8">
        <h1 className="text-2xl font-bold text-[var(--color-text)] sm:text-3xl">
          {t("onboarding.vehicle.title")}
        </h1>

        {simpleMode ? (
          <div className="mt-6 grid grid-cols-3 gap-3">
            {OPTIONS.map(({ value, icon: Icon, titleKey }) => {
              const isSelected = selected === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelected(value)}
                  className={`touch-target flex flex-col items-center gap-2 rounded-2xl border-4 p-3 py-5 ${
                    isSelected
                      ? "border-[var(--color-primary)] bg-[var(--color-secondary)]"
                      : "border-[var(--color-border)] bg-[var(--color-surface)]"
                  }`}
                >
                  <Icon size={40} color={isSelected ? "var(--color-primary)" : "var(--color-text-secondary)"} aria-hidden="true" />
                  <span className="text-center text-sm font-bold text-[var(--color-text)]">{t(titleKey)}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="mt-6 flex flex-col gap-4">
            {OPTIONS.map(({ value, icon: Icon, titleKey, bodyKey }) => (
              <SelectableCard
                key={value}
                selected={selected === value}
                onClick={() => setSelected(value)}
                className="flex items-center gap-4"
              >
                <span
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg"
                  style={{ background: selected === value ? "var(--color-primary)" : "var(--color-secondary)" }}
                >
                  <Icon size={22} color={selected === value ? "white" : "var(--color-primary)"} aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-lg font-bold text-[var(--color-text)]">{t(titleKey)}</span>
                  <span className="block text-sm text-[var(--color-text-secondary)]">{t(bodyKey)}</span>
                </span>
              </SelectableCard>
            ))}
          </div>
        )}
      </div>
      <StickyActionBar
        onBack={() => router.push("/journey/select-service")}
        onContinue={handleContinue}
        continueDisabled={!selected || saving}
      />
    </div>
  );
}

// Account-only: this screen reads or builds an application. The matching API
// routes reject unauthenticated calls independently — this wrapper just
// means the citizen lands on "Sign in to continue" instead of an error.
export default function VehiclePage() {
  return (
    <RequireAuth>
      <VehiclePageContent />
    </RequireAuth>
  );
}
