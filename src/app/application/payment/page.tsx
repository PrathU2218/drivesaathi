"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ShieldCheck, XCircle } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { api } from "@/lib/api-client";
import { isAtLeast } from "@/lib/nextAction";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { StatusBanner } from "@/components/ui/StatusBanner";
import type { Payment } from "@/types";

function PaymentPageContent() {
  const { t } = useI18n();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [fee, setFee] = useState(0);
  const [payment, setPayment] = useState<Payment | null>(null);
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    async function load() {
      const { application } = await api.applications.get();
      if (!isAtLeast(application.state, "APPLICATION_SUBMITTED")) {
        router.replace("/application");
        return;
      }
      const { fee, payment } = await api.payments.get();
      setFee(fee);
      setPayment(payment);
      setLoading(false);
    }
    load();
  }, [router]);

  const pay = async (simulateFailure: boolean) => {
    setPaying(true);
    try {
      const { payment } = await api.payments.pay(simulateFailure);
      setPayment(payment);
      if (payment.status === "success") {
        setTimeout(() => router.push("/application/appointment"), 700);
      }
    } finally {
      setPaying(false);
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
      <h1 className="text-2xl font-bold text-[var(--color-text)] sm:text-3xl">{t("payment.title")}</h1>

      <div className="mt-6">
        <StatusBanner kind="warning">
          <span className="flex items-center gap-2">
            <ShieldCheck size={18} aria-hidden="true" />
            {t("payment.notice")}
          </span>
        </StatusBanner>
      </div>

      <div className="mt-6 flex items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <span className="font-semibold text-[var(--color-text)]">{t("payment.fee")}</span>
        <span className="text-2xl font-extrabold text-[var(--color-text)]">₹{fee}</span>
      </div>

      {payment?.status === "success" ? (
        <div className="mt-6">
          <StatusBanner kind="success">
            <span className="flex items-center gap-2">
              <CheckCircle2 size={18} aria-hidden="true" />
              {t("payment.success")}
            </span>
          </StatusBanner>
        </div>
      ) : payment?.status === "failed" ? (
        <div className="mt-6 flex flex-col gap-3">
          <StatusBanner kind="error">
            <span className="flex items-center gap-2">
              <XCircle size={18} aria-hidden="true" />
              {t("payment.failed")}
            </span>
          </StatusBanner>
          <Button onClick={() => pay(false)} disabled={paying}>
            {t("payment.retry")}
          </Button>
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-3">
          <Button size="lg" onClick={() => pay(false)} disabled={paying}>
            {t("payment.pay")}
          </Button>
        </div>
      )}
    </div>
  );
}

// Account-only: this screen reads or builds an application. The matching API
// routes reject unauthenticated calls independently — this wrapper just
// means the citizen lands on "Sign in to continue" instead of an error.
export default function PaymentPage() {
  return (
    <RequireAuth>
      <PaymentPageContent />
    </RequireAuth>
  );
}
