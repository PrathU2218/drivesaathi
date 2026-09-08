// Core domain types for DriveSaathi's first-time driving licence journey.
// These mirror the synthetic DB tables: users, applicant_profiles,
// licence_journeys, documents, applications, payments, appointments, rtos, faq.

export type VehicleType = "motorcycle" | "car" | "both";

// A citizen can be on one of two guided journeys. The journey type is stored
// on the application itself and drives the state order, the tracker, and the
// next-action resolver — see lib/applicationStates.ts. It is deliberately
// NOT inferred on the client: the server decides and everything derives.
export type JourneyType = "NEW_LICENSE" | "RENEW_LICENSE";

export type Language = "en" | "hi";

export interface Rto {
  id: string;
  state: string;
  district: string;
  name: string;
  code: string;
}

export interface ApplicantProfile {
  sessionId: string;
  vehicleType?: VehicleType;
  state?: string;
  district?: string;
  rtoId?: string;
  age?: number;
  createdAt: string;
  updatedAt: string;
}

export interface EligibilityCheck {
  isEligible: boolean;
  reasons: {
    label: string;
    met: boolean;
    detail: string;
  }[];
  guidanceNote: string;
}

export type JourneyStepId =
  | "choose_route"
  | "prepare_learners"
  | "learners_test"
  | "driving_test"
  | "licence_issued";

export interface JourneyStep {
  id: JourneyStepId;
  titleKey: string;
  descriptionKey: string;
  status: "complete" | "current" | "upcoming";
}

export interface DocumentItem {
  id: string;
  titleKey: string;
  whyKey: string;
  required: boolean;
  status: "pending" | "ready";
}

export type ApplicationState =
  | "STARTED"
  | "PROFILE_COMPLETE"
  | "ELIGIBILITY_COMPLETE"
  | "DOCUMENTS_READY"
  | "APPLICATION_DRAFT"
  | "APPLICATION_SUBMITTED"
  | "PAYMENT_COMPLETE"
  | "APPOINTMENT_BOOKED"
  | "TEST_PENDING"
  | "TEST_COMPLETED"
  | "LICENCE_ISSUED";

export interface PersonalDetails {
  fullName: string;
  dob: string;
  mobile: string;
  address: string;
}

// Demo account. Passwords are stored only as a scrypt hash + salt (see
// lib/auth.ts); nothing here is a real identity and no government
// identifier (Aadhaar, real licence number) is ever collected.
export interface User {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  passwordSalt: string;
  createdAt: string;
}

// Synthetic renewal inputs. licenceNumber is a demo string, never validated
// against any real government record.
export interface RenewalDetails {
  licenceNumber: string;
  dob: string;
  expiryDate: string;
  vehicleType: VehicleType;
}

export interface Application {
  id: string;
  sessionId: string;
  // Undefined while the citizen is exploring anonymously. Set once the
  // application is claimed by (or created under) a signed-in account —
  // every ownership check on the server keys off this field.
  userId?: string;
  journeyType: JourneyType;
  state: ApplicationState;
  renewalDetails?: RenewalDetails;
  personalDetails?: PersonalDetails;
  vehicleType?: VehicleType;
  rtoId?: string;
  documentsReady: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Payment {
  id: string;
  applicationId: string;
  amount: number;
  status: "success" | "failed";
  transactionId: string;
  createdAt: string;
}

export interface AppointmentSlot {
  id: string;
  date: string;
  time: string;
  rtoId: string;
  booked: boolean;
}

export interface Appointment {
  id: string;
  applicationId: string;
  slotId: string;
  createdAt: string;
}

export interface FaqEntry {
  id: string;
  category:
    | "eligibility"
    | "documents"
    | "learners_licence"
    | "driving_test"
    | "fees"
    | "appointments"
    | "application_status";
  questionKey: string;
  answerKey: string;
}
