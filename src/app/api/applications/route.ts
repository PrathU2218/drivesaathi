import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { MockApplicationService } from "@/lib/services/applicationService";
import { resolveApplication, requireAuthenticatedApplication } from "@/lib/currentApplication";
import { stateIndex } from "@/lib/applicationStates";
import { assessRenewal } from "@/lib/renewalRules";

// "advance" is only for the pre-submission milestones. Submission, payment
// and appointment booking each have their own guarded endpoint that checks
// required data and ordering, so they must not be reachable by simply
// asking the state machine to move forward.
const ADVANCEABLE_STATES = [
  "PROFILE_COMPLETE",
  "ELIGIBILITY_COMPLETE",
  "DOCUMENTS_READY",
  "APPLICATION_DRAFT",
] as const;

// How far an anonymous (not signed-in) citizen may get. They can run the
// quick eligibility check and see the result; anything that builds a real
// application — documents, the form, submission — requires an account so
// the work can actually be saved to and retrieved by someone.
const MAX_ANONYMOUS_STATE = "ELIGIBILITY_COMPLETE" as const;

export async function GET() {
  const { application } = await resolveApplication();
  return NextResponse.json({ application });
}

const personalDetailsSchema = z
  .object({
    fullName: z.string().min(1),
    dob: z.string().min(1),
    mobile: z
      .string()
      .min(1)
      .refine((v) => v.replace(/\D/g, "").length === 10, {
        message: "Enter a valid 10-digit mobile number.",
      }),
    address: z.string().min(1),
  })
  .partial();

const renewalDetailsSchema = z
  .object({
    licenceNumber: z.string().min(4, "Enter the licence number printed on your licence."),
    dob: z.string().min(1),
    expiryDate: z.string().min(1),
    vehicleType: z.enum(["motorcycle", "car", "both"]),
  })
  .partial();

const draftSchema = z.object({
  action: z.literal("save_draft"),
  personalDetails: personalDetailsSchema.optional(),
  renewalDetails: renewalDetailsSchema.optional(),
  vehicleType: z.enum(["motorcycle", "car", "both"]).optional(),
  rtoId: z.string().optional(),
});

const submitSchema = z.object({ action: z.literal("submit") });

// Demo-only: the tracker lets a reviewer walk the post-appointment
// milestones that would otherwise be driven by the RTO. Kept separate from
// "advance" so the pre-submission path can never be used to skip the
// required-data and payment checks, and vice versa.
const SIMULATABLE_STATES = ["TEST_PENDING", "TEST_COMPLETED", "LICENCE_ISSUED"] as const;
const simulateSchema = z.object({
  action: z.literal("simulate_next"),
  to: z.enum(SIMULATABLE_STATES),
});

const journeySchema = z.object({
  action: z.literal("set_journey"),
  journeyType: z.enum(["NEW_LICENSE", "RENEW_LICENSE"]),
});

// "advance" lets earlier journey screens (profile, eligibility, documents)
// move the application forward through the same state machine that
// governs submission/payment/appointment — see lib/applicationStates.ts
// canTransition(), which validates against the application's own journey.
const advanceSchema = z.object({
  action: z.literal("advance"),
  to: z.enum(ADVANCEABLE_STATES),
});

export async function PATCH(req: NextRequest) {
  const json = await req.json().catch(() => null);
  const action = json && typeof json === "object" ? (json as Record<string, unknown>).action : undefined;

  // Dispatching on `action` first (rather than trying each schema in turn
  // and falling through to a generic error) means a validation failure
  // within a recognized action — e.g. a malformed mobile number — returns
  // its own specific message instead of a confusing "Unrecognized request."

  if (action === "advance") {
    const advance = advanceSchema.safeParse(json);
    if (!advance.success) {
      return NextResponse.json({ error: "Unrecognized request." }, { status: 400 });
    }
    const target = advance.data.to as Parameters<typeof MockApplicationService.advanceMilestone>[1];
    // Anonymous callers may advance only within the exploration prefix.
    const { user, application } = await resolveApplication();
    if (!user) {
      const limit = stateIndex(MAX_ANONYMOUS_STATE, application.journeyType);
      if (stateIndex(target, application.journeyType) > limit) {
        return NextResponse.json(
          { error: "Sign in to continue with your application.", code: "AUTH_REQUIRED" },
          { status: 401 }
        );
      }
    }
    const result = MockApplicationService.advanceMilestone(application.id, target);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json({ application: result.application });
  }

  // Everything below builds or submits a real application and is account-only.
  const auth = await requireAuthenticatedApplication();
  if (!auth.ok) return auth.response;
  const { application } = auth.resolved;

  if (action === "set_journey") {
    const parsed = journeySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Unrecognized request." }, { status: 400 });
    }
    const result = MockApplicationService.setJourneyType(application.id, parsed.data.journeyType);
    if (!result.ok) {
      return NextResponse.json({ error: result.error, code: result.code }, { status: 409 });
    }
    return NextResponse.json({ application: result.application });
  }

  if (action === "save_draft") {
    const draft = draftSchema.safeParse(json);
    if (!draft.success) {
      return NextResponse.json(
        { error: draft.error.issues[0]?.message ?? "That didn't look right — please check the values and try again." },
        { status: 400 }
      );
    }
    // Do not pass absent fields as explicit `undefined` values. Each wizard
    // step owns only part of the draft, and a later step must not erase the
    // data saved by an earlier one.
    const fields: Parameters<typeof MockApplicationService.saveDraft>[1] = {};
    if (draft.data.personalDetails !== undefined) fields.personalDetails = draft.data.personalDetails;
    if (draft.data.renewalDetails !== undefined) fields.renewalDetails = draft.data.renewalDetails;
    if (draft.data.vehicleType !== undefined) fields.vehicleType = draft.data.vehicleType;
    if (draft.data.rtoId !== undefined) fields.rtoId = draft.data.rtoId;
    const updated = MockApplicationService.saveDraft(application.id, fields);
    if (!updated) {
      return NextResponse.json(
        { error: "Your application has already been submitted, so it can no longer be edited.", code: "LOCKED" },
        { status: 409 }
      );
    }
    const assessment =
      updated?.journeyType === "RENEW_LICENSE" && updated.renewalDetails?.dob && updated.renewalDetails?.expiryDate
        ? assessRenewal(updated.renewalDetails)
        : null;
    return NextResponse.json({ application: updated, assessment });
  }

  if (action === "simulate_next") {
    const parsed = simulateSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Unrecognized request." }, { status: 400 });
    }
    const result = MockApplicationService.transition(application.id, parsed.data.to);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json({ application: result.application });
  }

  if (action === "submit") {
    const submit = submitSchema.safeParse(json);
    if (!submit.success) {
      return NextResponse.json({ error: "Unrecognized request." }, { status: 400 });
    }
    const result = MockApplicationService.submit(application.id);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json({ application: result.application });
  }

  return NextResponse.json({ error: "Unrecognized request." }, { status: 400 });
}
