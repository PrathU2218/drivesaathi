"use client";

import type {
  Application,
  ApplicationState,
  Appointment,
  AppointmentSlot,
  ApplicantProfile,
  DocumentItem,
  EligibilityCheck,
  FaqEntry,
  JourneyType,
  Payment,
  PersonalDetails,
  RenewalDetails,
  Rto,
  VehicleType,
} from "@/types";
import type { RenewalAssessment } from "@/lib/renewalRules";
import type { DemoLicence } from "@/lib/licence";
import type { NextAction } from "@/lib/nextAction";

async function jsonFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Preserve the machine-readable code so callers can distinguish "you
    // need to sign in" from a genuine failure and route accordingly.
    const err = new Error(data?.error ?? "Something didn't go as expected.") as Error & { code?: string };
    if (data?.code) err.code = data.code;
    throw err;
  }
  return data as T;
}

export const api = {
  journey: {
    get: () => jsonFetch<{ profile: ApplicantProfile | null }>("/api/journey"),
    patch: (fields: Partial<Pick<ApplicantProfile, "vehicleType" | "state" | "district" | "rtoId" | "age">>) =>
      jsonFetch<{ profile: ApplicantProfile }>("/api/journey", {
        method: "PATCH",
        body: JSON.stringify(fields),
      }),
  },
  rtos: {
    states: () => jsonFetch<{ states: string[] }>("/api/rtos?mode=states"),
    districts: (state: string) =>
      jsonFetch<{ districts: string[] }>(`/api/rtos?mode=districts&state=${encodeURIComponent(state)}`),
    list: (state: string, district: string) =>
      jsonFetch<{ rtos: Rto[] }>(
        `/api/rtos?mode=rtos&state=${encodeURIComponent(state)}&district=${encodeURIComponent(district)}`
      ),
    search: (q: string) => jsonFetch<{ rtos: Rto[] }>(`/api/rtos?q=${encodeURIComponent(q)}`),
    byId: (id: string) => jsonFetch<{ rto: Rto | null }>(`/api/rtos?mode=byId&id=${encodeURIComponent(id)}`),
  },
  intake: {
    parse: (text: string) =>
      jsonFetch<{
        result: { vehicleType: VehicleType | null; age: number | null; state: string | null };
        assisted: { vehicleType: boolean; age: boolean; state: boolean };
      }>("/api/journey/parse", { method: "POST", body: JSON.stringify({ text }) }),
  },
  eligibility: {
    check: (input: { vehicleType: VehicleType; age: number; state: string }) =>
      jsonFetch<{ result: EligibilityCheck }>("/api/eligibility", {
        method: "POST",
        body: JSON.stringify(input),
      }),
  },
  documents: {
    list: () => jsonFetch<{ documents: DocumentItem[] }>("/api/documents"),
    assist: (text: string) =>
      jsonFetch<{ suggestions: { documentId: string; matchedText: string; confidence: "likely" | "possible" }[]; available: boolean }>(
        "/api/documents/assist",
        { method: "POST", body: JSON.stringify({ text }) }
      ),
    markReady: (documentId: string) =>
      jsonFetch<{ documents: DocumentItem[] }>("/api/documents", {
        method: "POST",
        body: JSON.stringify({ documentId }),
      }),
  },
  applications: {
    get: () => jsonFetch<{ application: Application }>("/api/applications"),
    saveDraft: (fields: {
      personalDetails?: Partial<PersonalDetails>;
      renewalDetails?: Partial<RenewalDetails>;
      vehicleType?: VehicleType;
      rtoId?: string;
    }) =>
      jsonFetch<{ application: Application; assessment: RenewalAssessment | null }>("/api/applications", {
        method: "PATCH",
        body: JSON.stringify({ action: "save_draft", ...fields }),
      }),
    setJourney: (journeyType: JourneyType) =>
      jsonFetch<{ application: Application }>("/api/applications", {
        method: "PATCH",
        body: JSON.stringify({ action: "set_journey", journeyType }),
      }),
    submit: () =>
      jsonFetch<{ application: Application }>("/api/applications", {
        method: "PATCH",
        body: JSON.stringify({ action: "submit" }),
      }),
    simulateNext: (to: ApplicationState) =>
      jsonFetch<{ application: Application }>("/api/applications", {
        method: "PATCH",
        body: JSON.stringify({ action: "simulate_next", to }),
      }),
    advance: (to: ApplicationState) =>
      jsonFetch<{ application: Application }>("/api/applications", {
        method: "PATCH",
        body: JSON.stringify({ action: "advance", to }),
      }),
  },
  payments: {
    get: () => jsonFetch<{ fee: number; payment: Payment | null }>("/api/payments"),
    pay: (simulateFailure = false) =>
      jsonFetch<{ payment: Payment }>("/api/payments", {
        method: "POST",
        body: JSON.stringify({ simulateFailure }),
      }),
  },
  appointments: {
    list: (rtoId?: string) =>
      jsonFetch<{ appointment: Appointment | null; slot: AppointmentSlot | null; slots: AppointmentSlot[] }>(
        `/api/appointments${rtoId ? `?rtoId=${encodeURIComponent(rtoId)}` : ""}`
      ),
    book: (slotId: string) =>
      jsonFetch<{ appointment: Appointment }>("/api/appointments", {
        method: "POST",
        body: JSON.stringify({ slotId }),
      }),
  },
  tracker: {
    get: () =>
      jsonFetch<{
        application: Application;
        tracker: {
          journeyType: JourneyType;
          stages: { state: ApplicationState; labelKey: string; explainKey: string; status: string }[];
          nextAction: NextAction;
        };
      }>("/api/tracker"),
  },
  licence: {
    get: () =>
      jsonFetch<{ licence: DemoLicence | null; rtoName: string | null }>("/api/licence"),
  },
  demo: {
    reset: () => jsonFetch<{ ok: boolean }>("/api/demo/reset", { method: "POST" }),
  },
  faq: {
    list: (category?: string) =>
      jsonFetch<{ faq: FaqEntry[] }>(`/api/faq${category ? `?category=${encodeURIComponent(category)}` : ""}`),
  },
};
