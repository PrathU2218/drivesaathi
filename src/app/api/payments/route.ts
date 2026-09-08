import { NextRequest, NextResponse } from "next/server";
import { MockPaymentService } from "@/lib/services/paymentService";
import { requireAuthenticatedApplication } from "@/lib/currentApplication";

export async function GET() {
  const auth = await requireAuthenticatedApplication();
  if (!auth.ok) return auth.response;
  const { application } = auth.resolved;
  const payment = MockPaymentService.latestFor(application.id);
  return NextResponse.json({ fee: MockPaymentService.fee(), payment: payment ?? null });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuthenticatedApplication();
  if (!auth.ok) return auth.response;
  const { application } = auth.resolved;
  const json = await req.json().catch(() => ({}));
  const simulateFailure = Boolean(json?.simulateFailure);

  const result = MockPaymentService.pay(application.id, simulateFailure);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }
  return NextResponse.json({ payment: result.payment });
}
