// DriveSaathi data layer.
//
// This is a synthetic implementation of the schema described in the product
// spec (users, applicant_profiles, licence_journeys, documents,
// applications, payments, appointments, rtos, faq). It is deliberately kept
// storage-agnostic behind the functions below so it can be swapped for a
// real Postgres/SQLite adapter without touching the API routes or mock
// services that call it — see README "Swapping in a real database".
//
// Data lives in memory (a global, so it survives Next.js dev-mode Fast
// Refresh) AND is mirrored to a local JSON file on every write, so it also
// survives a full dev-server restart — which otherwise silently resets
// every in-progress application while the browser tab still shows the old,
// now-stale state. This is still a mock, not a real database: it's a single
// JSON file with no concurrent-writer safety, meant only to keep one local
// demo session intact across restarts. Delete the file any time to reset
// demo data from a clean slate.

import fs from "fs";
import path from "path";
import type {
  ApplicantProfile,
  Application,
  Appointment,
  AppointmentSlot,
  DocumentItem,
  FaqEntry,
  Payment,
  Rto,
  User,
} from "@/types";
import { APPLICATION_STATE_ORDER, canTransition } from "@/lib/applicationStates";

export { APPLICATION_STATE_ORDER, canTransition };

interface DbShape {
  users: Map<string, User>;
  applicantProfiles: Map<string, ApplicantProfile>;
  applications: Map<string, Application>;
  payments: Map<string, Payment>;
  appointmentSlots: Map<string, AppointmentSlot>;
  appointments: Map<string, Appointment>;
  documentReadiness: Map<string, Set<string>>;
  rtos: Rto[];
  faq: FaqEntry[];
}

// Use a global to survive Next.js dev-mode hot reloads within the same
// process.
const globalForDb = globalThis as unknown as { __drivesaathiDb?: DbShape };

const DATA_FILE = path.join(process.cwd(), ".drivesaathi-data.json");

// Tests run getDb() fresh per file and expect a clean, isolated seed every
// time — they must never read or write the real on-disk snapshot (that
// would leak state between unrelated test files sharing the same
// filesystem). Vitest sets process.env.VITEST automatically.
const PERSIST_TO_DISK = !process.env.VITEST;

function seedRtos(): Rto[] {
  const data: [string, string, string][] = [
    ["Maharashtra", "Pune", "RTO Pune (MH-12)"],
    ["Maharashtra", "Mumbai Central", "RTO Mumbai Central (MH-01)"],
    ["Maharashtra", "Nagpur", "RTO Nagpur (MH-31)"],
    ["Gujarat", "Surat", "RTO Surat (GJ-05)"],
    ["Gujarat", "Ahmedabad", "RTO Ahmedabad (GJ-01)"],
    ["Karnataka", "Bengaluru Central", "RTO Bengaluru Central (KA-01)"],
    ["Karnataka", "Mysuru", "RTO Mysuru (KA-09)"],
    ["Delhi", "South Delhi", "RTO South Delhi (DL-03)"],
    ["Delhi", "West Delhi", "RTO West Delhi (DL-08)"],
    ["Bihar", "Patna", "RTO Patna (BR-01)"],
    ["Tamil Nadu", "Chennai Central", "RTO Chennai Central (TN-01)"],
    ["Uttar Pradesh", "Lucknow", "RTO Lucknow (UP-32)"],
  ];
  return data.map(([state, district, name], i) => ({
    id: `rto-${i + 1}`,
    state,
    district,
    name,
    code: name.match(/\(([^)]+)\)/)?.[1] ?? "",
  }));
}

function seedFaq(): FaqEntry[] {
  const rows: [FaqEntry["category"], string, string][] = [
    ["eligibility", "faq.eligibility.age.q", "faq.eligibility.age.a"],
    ["eligibility", "faq.eligibility.gearless.q", "faq.eligibility.gearless.a"],
    ["documents", "faq.documents.list.q", "faq.documents.list.a"],
    ["documents", "faq.documents.original.q", "faq.documents.original.a"],
    ["learners_licence", "faq.learners.what.q", "faq.learners.what.a"],
    ["learners_licence", "faq.learners.validity.q", "faq.learners.validity.a"],
    ["driving_test", "faq.test.retake.q", "faq.test.retake.a"],
    ["fees", "faq.fees.amount.q", "faq.fees.amount.a"],
    ["appointments", "faq.appointments.reschedule.q", "faq.appointments.reschedule.a"],
    ["application_status", "faq.status.stuck.q", "faq.status.stuck.a"],
  ];
  return rows.map(([category, questionKey, answerKey], i) => ({
    id: `faq-${i + 1}`,
    category,
    questionKey,
    answerKey,
  }));
}

function seedAppointmentSlots(rtos: Rto[]): Map<string, AppointmentSlot> {
  const slots = new Map<string, AppointmentSlot>();
  const templates = [
    { date: "2026-09-12", time: "10:00 AM" },
    { date: "2026-09-12", time: "11:30 AM" },
    { date: "2026-09-13", time: "9:30 AM" },
    { date: "2026-09-13", time: "2:00 PM" },
    { date: "2026-09-15", time: "10:30 AM" },
  ];
  let n = 1;
  for (const rto of rtos) {
    for (const t of templates) {
      const id = `slot-${n++}`;
      slots.set(id, { id, date: t.date, time: t.time, rtoId: rto.id, booked: false });
    }
  }
  return slots;
}

function createDb(): DbShape {
  const rtos = seedRtos();
  return {
    users: new Map(),
    applicantProfiles: new Map(),
    applications: new Map(),
    payments: new Map(),
    appointmentSlots: seedAppointmentSlots(rtos),
    appointments: new Map(),
    documentReadiness: new Map(),
    rtos,
    faq: seedFaq(),
  };
}

function serialize(db: DbShape): string {
  return JSON.stringify({
    users: Array.from(db.users.entries()),
    applicantProfiles: Array.from(db.applicantProfiles.entries()),
    applications: Array.from(db.applications.entries()),
    payments: Array.from(db.payments.entries()),
    appointmentSlots: Array.from(db.appointmentSlots.entries()),
    appointments: Array.from(db.appointments.entries()),
    documentReadiness: Array.from(db.documentReadiness.entries()).map(([k, v]) => [k, Array.from(v)]),
    rtos: db.rtos,
    faq: db.faq,
  });
}

function tryLoadPersisted(): DbShape | null {
  if (!PERSIST_TO_DISK) return null;
  try {
    if (!fs.existsSync(DATA_FILE)) return null;
    const raw = JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
    return {
      users: new Map(raw.users ?? []),
      applicantProfiles: new Map(raw.applicantProfiles ?? []),
      // Snapshots written before the renewal journey existed have no
      // journeyType — backfill rather than leaving an undefined field that
      // every state lookup would then have to defend against.
      applications: new Map(
        (raw.applications ?? []).map(([k, v]: [string, Application]) => [
          k,
          { ...v, journeyType: v.journeyType ?? "NEW_LICENSE" },
        ])
      ),
      payments: new Map(raw.payments ?? []),
      appointmentSlots: new Map(raw.appointmentSlots ?? []),
      appointments: new Map(raw.appointments ?? []),
      documentReadiness: new Map(
        (raw.documentReadiness ?? []).map(([k, v]: [string, string[]]) => [k, new Set(v)])
      ),
      rtos: raw.rtos ?? seedRtos(),
      faq: raw.faq ?? seedFaq(),
    };
  } catch {
    // Corrupted or unreadable snapshot — fall back to a fresh seed rather
    // than crash the app over stale demo data.
    return null;
  }
}

// Call after any mutation. Best-effort: a write failure (e.g. read-only
// filesystem on some hosts) never breaks the request — it just means that
// particular host won't survive a restart, same as before this existed.
export function persistDb(): void {
  if (!PERSIST_TO_DISK) return;
  const db = getDb();
  try {
    fs.writeFileSync(DATA_FILE, serialize(db));
  } catch {
    // ignore — best-effort persistence only
  }
}

export function getDb(): DbShape {
  if (!globalForDb.__drivesaathiDb) {
    globalForDb.__drivesaathiDb = tryLoadPersisted() ?? createDb();
  }
  return globalForDb.__drivesaathiDb;
}

export function documentChecklistFor(): DocumentItem[] {
  // Static personalized-enough checklist for the demo scope. In a fuller
  // build this would branch on vehicle type, age, and state.
  return [
    { id: "doc-identity", titleKey: "doc.identity.title", whyKey: "doc.identity.why", required: true, status: "pending" },
    { id: "doc-address", titleKey: "doc.address.title", whyKey: "doc.address.why", required: true, status: "pending" },
    { id: "doc-age", titleKey: "doc.age.title", whyKey: "doc.age.why", required: true, status: "pending" },
    { id: "doc-photo", titleKey: "doc.photo.title", whyKey: "doc.photo.why", required: true, status: "pending" },
    { id: "doc-medical", titleKey: "doc.medical.title", whyKey: "doc.medical.why", required: false, status: "pending" },
  ];
}
