"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { api } from "@/lib/api-client";
import { isAtLeast, resolveNextAction } from "@/lib/nextAction";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { NextActionCard } from "@/components/journey/NextActionCard";
import { SafetyTipCard } from "@/components/journey/SafetyTipCard";
import { ConfirmationBadge } from "@/components/illustrations/ConfirmationBadge";
import type { Application, AppointmentSlot, Payment, Rto } from "@/types";

function ConfirmationPageContent() {
  const { t } = useI18n();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [application, setApplication] = useState<Application | null>(null);
  const [payment, setPayment] = useState<Payment | null>(null);
  const [slot, setSlot] = useState<AppointmentSlot | null>(null);
  const [rto, setRto] = useState<Rto | null>(null);
  const [showReceipt, setShowReceipt] = useState(false);

  useEffect(() => {
    async function load() {
      const { application } = await api.applications.get();
      if (!isAtLeast(application.state, "APPOINTMENT_BOOKED")) {
        router.replace("/application");
        return;
      }
      setApplication(application);

      const [{ payment }, { slot }, rtoRes] = await Promise.all([
        api.payments.get(),
        api.appointments.list(),
        application.rtoId ? api.rtos.byId(application.rtoId) : Promise.resolve({ rto: null }),
      ]);
      setPayment(payment);
      setSlot(slot);
      setRto(rtoRes.rto);
      setLoading(false);
    }
    load();
  }, [router]);

  if (loading || !application) {
    return (
      <div className="mx-auto max-w-xl px-4 py-8">
        <Spinner label={t("common.loading")} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-10 text-center">
      <div className="mx-auto max-w-xs">
        <ConfirmationBadge />
      </div>
      <h1 className="mt-4 text-3xl font-extrabold text-[var(--color-text)]">{t("confirmation.title")}</h1>

      <div className="mt-8 space-y-4 text-left">
        <ConfirmationRow label={t("confirmation.applicationId")} value={application.id} />
        {payment && <ConfirmationRow label={t("confirmation.transactionId")} value={payment.transactionId} />}
        {slot && (
          <ConfirmationRow
            label={t("confirmation.appointment")}
            value={`${new Date(slot.date + "T00:00:00").toLocaleDateString("en-IN", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })} · ${slot.time}${rto ? ` — ${rto.name}` : ""}`}
          />
        )}
      </div>

      {showReceipt && payment && (
        <div className="mt-6 rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-secondary)] p-5 text-left text-sm">
          <p className="font-semibold text-[var(--color-text)]">{t("brand.demoData")}</p>
          <p className="mt-2 text-[var(--color-text-secondary)]">{t("payment.fee")}: ₹{payment.amount}</p>
          <p className="text-[var(--color-text-secondary)]">
            {new Date(payment.createdAt).toLocaleString("en-IN")}
          </p>
        </div>
      )}

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Button size="lg" onClick={() => router.push("/track")}>
          {t("confirmation.trackCta")}
        </Button>
        <Button variant="secondary" size="lg" onClick={() => setShowReceipt((v) => !v)}>
          {t("confirmation.receiptCta")}
        </Button>
      </div>

      <div className="mt-8 text-left">
        <NextActionCard nextAction={resolveNextAction(application)} />
      </div>

      <div className="mt-4 text-left">
        <SafetyTipCard application={application} />
      </div>
    </div>
  );
}

function ConfirmationRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">{label}</p>
      <p className="mt-1 text-lg font-bold text-[var(--color-text)]">{value}</p>
    </div>
  );
}

// Account-only: this screen reads or builds an application. The matching API
// routes reject unauthenticated calls independently — this wrapper just
// means the citizen lands on "Sign in to continue" instead of an error.
export default function ConfirmationPage() {
  return (
    <RequireAuth>
      <ConfirmationPageContent />
    </RequireAuth>
  );
}
