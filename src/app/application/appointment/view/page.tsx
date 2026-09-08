"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, MapPin } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { api } from "@/lib/api-client";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { StatusBanner } from "@/components/ui/StatusBanner";
import type { Appointment, AppointmentSlot, ApplicationState } from "@/types";

// Read-only view of the appointment the citizen already booked. No booking
// logic lives here — it reads the same appointment record the booking screen
// wrote, so there is one appointment system, not two.
//
// Also doubles as the destination for TEST_PENDING and TEST_COMPLETED's
// "View test details" / "View status" — both used to route back to /track,
// which is the page that CTA is itself shown on, so it was a dead click. The
// application's own state decides which framing to show: an upcoming test
// still needs "what to bring"; a completed one shouldn't imply the test
// hasn't happened yet.
function AppointmentView() {
  const { t } = useI18n();
  const router = useRouter();
  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [slot, setSlot] = useState<AppointmentSlot | null>(null);
  const [rtoName, setRtoName] = useState<string | null>(null);
  const [applicationState, setApplicationState] = useState<ApplicationState | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [res, appRes] = await Promise.all([api.appointments.list(), api.applications.get()]);
        setAppointment(res.appointment ?? null);
        setSlot(res.slot ?? null);
        setApplicationState(appRes.application.state);
        if (appRes.application.rtoId) {
          const { rto } = await api.rtos.byId(appRes.application.rtoId);
          setRtoName(rto?.name ?? null);
        }
      } catch {
        setAppointment(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const testCompleted = applicationState === "TEST_COMPLETED" || applicationState === "LICENCE_ISSUED";

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8">
        <Spinner label={t("common.loading")} />
      </div>
    );
  }

  if (!appointment) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8">
        <h1 className="text-2xl font-bold text-[var(--color-text)]">{t("appointmentView.title")}</h1>
        <div className="mt-4">
          <StatusBanner kind="warning">{t("appointmentView.none")}</StatusBanner>
        </div>
        <div className="mt-6">
          <Button size="lg" onClick={() => router.push("/track")}>
            {t("appointmentView.backToTracker")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <div className="flex items-center gap-3">
        <CalendarCheck size={28} className="text-[var(--color-primary)]" aria-hidden="true" />
        <h1 className="text-2xl font-bold text-[var(--color-text)] sm:text-3xl">{t("appointmentView.title")}</h1>
      </div>
      <p className="mt-2 text-[var(--color-text-secondary)]">
        {t(testCompleted ? "appointmentView.completedSubtitle" : "appointmentView.subtitle")}
      </p>

      <Card className="mt-6">
        <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-success)]">
          {t(testCompleted ? "appointmentView.statusCompleted" : "appointmentView.statusConfirmed")}
        </p>
        <dl className="mt-3 flex flex-col gap-3">
          {slot && (
            <>
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-sm text-[var(--color-text-secondary)]">{t("appointmentView.date")}</dt>
                <dd className="text-sm font-semibold text-[var(--color-text)]">
                  {new Date(slot.date + "T00:00:00").toLocaleDateString("en-IN", {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </dd>
              </div>
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-sm text-[var(--color-text-secondary)]">{t("appointmentView.time")}</dt>
                <dd className="text-sm font-semibold text-[var(--color-text)]">{slot.time}</dd>
              </div>
            </>
          )}
          {rtoName && (
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="flex items-center gap-1 text-sm text-[var(--color-text-secondary)]">
                <MapPin size={14} aria-hidden="true" />
                {t("appointmentView.location")}
              </dt>
              <dd className="text-sm font-semibold text-[var(--color-text)]">{rtoName}</dd>
            </div>
          )}
        </dl>
      </Card>

      {testCompleted ? (
        <div className="mt-4 rounded-xl border border-[var(--color-border)] p-4">
          <p className="text-sm text-[var(--color-text-secondary)]">{t("appointmentView.completedNote")}</p>
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-[var(--color-border)] p-4">
          <h2 className="font-bold text-[var(--color-text)]">{t("appointmentView.bringTitle")}</h2>
          <ul className="mt-2 list-disc pl-5 text-sm text-[var(--color-text-secondary)]">
            <li>{t("appointmentView.bring1")}</li>
            <li>{t("appointmentView.bring2")}</li>
            <li>{t("appointmentView.bring3")}</li>
          </ul>
        </div>
      )}

      <div className="mt-6">
        <Button size="lg" onClick={() => router.push("/track")}>
          {t("appointmentView.backToTracker")}
        </Button>
      </div>
    </div>
  );
}

export default function AppointmentViewPage() {
  return (
    <RequireAuth>
      <AppointmentView />
    </RequireAuth>
  );
}
