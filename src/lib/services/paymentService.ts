import { getDb, persistDb } from "@/lib/db";
import { MockApplicationService } from "@/lib/services/applicationService";
import type { Payment } from "@/types";

const DEMO_FEE = 350; // synthetic fee, INR

function newTxnId() {
  const n = Math.floor(100000 + Math.random() * 899999);
  return `DEMO-TXN-${n}`;
}

// MockPaymentService — simulated payment only. No real payment gateway is
// ever contacted; this exists purely to demonstrate the state transition and
// give the citizen a transaction ID to track against.
export const MockPaymentService = {
  fee(): number {
    return DEMO_FEE;
  },

  pay(applicationId: string, simulateFailure = false): { ok: boolean; payment?: Payment; error?: string } {
    const db = getDb();
    const application = db.applications.get(applicationId);
    if (!application) return { ok: false, error: "Application not found." };
    if (application.state !== "APPLICATION_SUBMITTED" && application.state !== "PAYMENT_COMPLETE") {
      return { ok: false, error: "Submit the application before paying the demo fee." };
    }

    const payment: Payment = {
      id: `pay-${db.payments.size + 1}`,
      applicationId,
      amount: DEMO_FEE,
      status: simulateFailure ? "failed" : "success",
      transactionId: newTxnId(),
      createdAt: new Date().toISOString(),
    };
    db.payments.set(payment.id, payment);
    persistDb();

    if (!simulateFailure) {
      MockApplicationService.transition(applicationId, "PAYMENT_COMPLETE");
    }
    return { ok: true, payment };
  },

  latestFor(applicationId: string): Payment | undefined {
    const db = getDb();
    return Array.from(db.payments.values())
      .filter((p) => p.applicationId === applicationId)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0];
  },
};
