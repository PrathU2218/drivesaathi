"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { api } from "@/lib/api-client";
import { isAtLeast } from "@/lib/nextAction";
import { Button } from "@/components/ui/Button";
import { SelectableCard } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { StatusBanner } from "@/components/ui/StatusBanner";
import type { AppointmentSlot } from "@/types";

function AppointmentPageContent() {
  const { t } = useI18n();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [slots, setSlots] = useState<AppointmentSlot[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const { application } = await api.applications.get();
      if (!isAtLeast(application.state, "PAYMENT_COMPLETE")) {
        router.replace("/application");
        return;
      }
      if (application.state === "APPOINTMENT_BOOKED" || application.state === "TEST_PENDING") {
        router.replace("/application/confirmation");
        return;
      }
      const { slots } = await api.appointments.list(application.rtoId);
      setSlots(slots);
      setLoading(false);
    }
    load();
  }, [router]);

  const book = async () => {
    if (!selected) return;
    setBooking(true);
    setError(null);
    try {
      await api.appointments.book(selected);
      router.push("/application/confirmation");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.error.generic"));
    } finally {
      setBooking(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-xl px-4 py-8">
        <Spinner label={t("common.loading")} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <div className="flex items-center gap-3">
        <CalendarClock size={28} color="var(--color-primary)" aria-hidden="true" />
        <h1 className="text-2xl font-bold text-[var(--color-text)] sm:text-3xl">{t("appointment.title")}</h1>
      </div>
      <p className="mt-2 text-sm font-medium text-[var(--color-text-secondary)]">{t("appointment.subtitle")}</p>

      {slots.length === 0 && (
        <div className="mt-6">
          <StatusBanner kind="warning">{t("appointment.none")}</StatusBanner>
        </div>
      )}

      <div className="mt-6 flex flex-col gap-3">
        {slots.map((slot) => (
          <SelectableCard key={slot.id} selected={selected === slot.id} onClick={() => setSelected(slot.id)}>
            <span className="block font-semibold text-[var(--color-text)]">
              {new Date(slot.date + "T00:00:00").toLocaleDateString("en-IN", {
                day: "numeric",
                month: "long",
              })}
            </span>
            <span className="block text-sm text-[var(--color-text-secondary)]">{slot.time}</span>
          </SelectableCard>
        ))}
      </div>

      {error && (
        <div className="mt-4">
          <StatusBanner kind="error">{error}</StatusBanner>
        </div>
      )}

      {slots.length > 0 && (
        <div className="mt-6">
          <Button size="lg" onClick={book} disabled={!selected || booking}>
            {t("appointment.book")}
          </Button>
        </div>
      )}
    </div>
  );
}

// Account-only: this screen reads or builds an application. The matching API
// routes reject unauthenticated calls independently — this wrapper just
// means the citizen lands on "Sign in to continue" instead of an error.
export default function AppointmentPage() {
  return (
    <RequireAuth>
      <AppointmentPageContent />
    </RequireAuth>
  );
}
