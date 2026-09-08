"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bike, Car, CheckCircle2, Layers } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { SubmittedApplicationView } from "@/components/journey/SubmittedApplicationView";
import { api } from "@/lib/api-client";
import { onEnterAdvance } from "@/lib/keyboard";
import { isAtLeast } from "@/lib/nextAction";
import { isApplicationLocked } from "@/lib/applicationStates";
import { checkDob } from "@/lib/eligibilityRules";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { MiniStepper } from "@/components/journey/MiniStepper";
import { LocationPicker } from "@/components/journey/LocationPicker";
import { SelectableCard } from "@/components/ui/Card";
import type { Application, DocumentItem, PersonalDetails, Rto, VehicleType } from "@/types";

const STEP_KEYS = [
  "application.section.personal",
  "application.section.licence",
  "application.section.documents",
  "application.section.review",
];

const VEHICLE_OPTIONS: { value: VehicleType; icon: typeof Bike; titleKey: string }[] = [
  { value: "motorcycle", icon: Bike, titleKey: "onboarding.vehicle.motorcycle.title" },
  { value: "car", icon: Car, titleKey: "onboarding.vehicle.car.title" },
  { value: "both", icon: Layers, titleKey: "onboarding.vehicle.both.title" },
];

function ApplicationPageContent() {
  const { t } = useI18n();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState(1);
  const [application, setApplication] = useState<Application | null>(null);
  const [rto, setRto] = useState<Rto | null>(null);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [personal, setPersonal] = useState<Partial<PersonalDetails>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Editable licence/location fields for step 2. Seeded from whatever the
  // application already has, falling back to the onboarding profile — see
  // the load() effect below for why that fallback matters.
  const [vehicleType, setVehicleType] = useState<VehicleType | "">("");
  const [locState, setLocState] = useState("");
  const [locDistrict, setLocDistrict] = useState("");
  const [locRtoId, setLocRtoId] = useState("");
  const [savingLicence, setSavingLicence] = useState(false);

  useEffect(() => {
    async function load() {
      const { application } = await api.applications.get();
      if (!isAtLeast(application.state, "DOCUMENTS_READY", application.journeyType)) {
        router.replace("/documents");
        return;
      }
      if (application.state === "DOCUMENTS_READY") {
        await api.applications.advance("APPLICATION_DRAFT").catch(() => {});
      }
      const [{ application: fresh }, { documents }, { profile }] = await Promise.all([
        api.applications.get(),
        api.documents.list(),
        api.journey.get(),
      ]);

      // Renewal details are collected before this wizard, on
      // /journey/renewal. A renewal therefore begins with document review,
      // rather than presenting the new-licence personal and RTO screens a
      // second time. If that earlier data is absent, send the citizen back
      // to the single form that owns it instead of exposing an incomplete
      // version of this wizard.
      const isRenewal = fresh.journeyType === "RENEW_LICENSE";
      const renewalDetailsComplete = Boolean(
        fresh.personalDetails?.fullName && fresh.vehicleType && fresh.rtoId
      );
      if (isRenewal && !renewalDetailsComplete) {
        router.replace("/journey/renewal");
        return;
      }
      setApplication(fresh);
      setDocuments(documents);
      if (fresh.personalDetails) setPersonal(fresh.personalDetails);
      if (isRenewal) setStep(3);

      // The application's own vehicleType/rtoId only get set once step 2 is
      // saved. Until then, seed the editable fields from the onboarding
      // profile (/api/journey) so the citizen's earlier answers actually
      // carry forward instead of showing up blank.
      const seedVehicle = fresh.vehicleType ?? profile?.vehicleType ?? "";
      const seedRtoId = fresh.rtoId ?? profile?.rtoId ?? "";
      setVehicleType(seedVehicle);
      setLocRtoId(seedRtoId);

      if (seedRtoId) {
        const { rto } = await api.rtos.byId(seedRtoId);
        setRto(rto);
        if (rto) {
          setLocState(rto.state);
          setLocDistrict(rto.district);
        }
      } else if (profile?.state) {
        setLocState(profile.state);
        if (profile.district) setLocDistrict(profile.district);
      }

      setLoading(false);
    }
    load();
  }, [router]);

  const savePersonal = async () => {
    const nextErrors: Record<string, string> = {};
    (["fullName", "dob", "mobile", "address"] as const).forEach((field) => {
      if (!personal[field]?.trim()) nextErrors[field] = t("application.error.required");
    });
    // DOB is the authority on age. Checked here so the citizen is told
    // immediately and in plain language, and again server-side at submit so
    // a bypassed form still cannot produce an underage application.
    if (!nextErrors.dob && personal.dob) {
      const dobCheck = checkDob(personal.dob, application?.vehicleType ?? (vehicleType || undefined));
      if (!dobCheck.ok && dobCheck.messageKey) nextErrors.dob = t(dobCheck.messageKey);
    }
    if (!nextErrors.mobile && personal.mobile) {
      const digitsOnly = personal.mobile.replace(/\D/g, "");
      if (digitsOnly.length !== 10) nextErrors.mobile = t("application.error.mobileInvalid");
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    const { application: updated } = await api.applications.saveDraft({ personalDetails: personal });
    setApplication(updated);
    setStep(2);
  };

  const saveLicence = async () => {
    if (!vehicleType || !locRtoId) return;
    setSavingLicence(true);
    try {
      const { application: updated } = await api.applications.saveDraft({
        vehicleType,
        rtoId: locRtoId,
      });
      setApplication(updated);
      const { rto } = await api.rtos.byId(locRtoId);
      setRto(rto);
      setStep(3);
    } finally {
      setSavingLicence(false);
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      await api.applications.submit();
      router.push("/application/payment");
    } catch (err) {
      const message = err instanceof Error ? err.message : t("common.error.generic");
      const reviewLooksComplete = Boolean(personal.fullName && application?.vehicleType && rto);
      if (message.includes("Required fields are missing") && reviewLooksComplete) {
        setSubmitError(t("application.error.staleSession"));
      } else {
        setSubmitError(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  // The review screen used to trust whatever state the wizard had
  // accumulated as it went — which could silently disagree with the
  // server if anything happened to the server-side data mid-session (see
  // README "Recent fixes"). Every step forward from here re-fetches live
  // truth from the server before displaying it, so review can never show
  // something the server doesn't actually have; a real gap shows up as a
  // visible "—" right here instead of a surprise at the final submit.
  //
  // Pulled out as its own function (not just effect-local) so the "Sync
  // application" button can re-run the exact same check on demand, without
  // a full page reload — per the guided-journey plan's "server is the
  // source of truth" principle: syncing means re-fetching, not restarting.
  const refreshForReview = async () => {
    const [{ application: fresh }, { documents: freshDocs }] = await Promise.all([
      api.applications.get(),
      api.documents.list(),
    ]);
    setApplication(fresh);
    setDocuments(freshDocs);
    setPersonal(fresh.personalDetails ?? {});
    if (fresh.rtoId) {
      const { rto: freshRto } = await api.rtos.byId(fresh.rtoId);
      setRto(freshRto);
    } else {
      setRto(null);
    }
  };

  useEffect(() => {
    if (step !== 4 || !application) return;
    refreshForReview();
    // Only re-run when the step actually becomes 4 — re-fetching on every
    // `application` identity change would loop, since this effect is what
    // sets `application`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const handleSync = async () => {
    setSyncing(true);
    setSubmitError(null);
    try {
      await refreshForReview();
    } finally {
      setSyncing(false);
    }
  };

  if (loading || !application) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8">
        <Spinner label={t("common.loading")} />
      </div>
    );
  }

  // Past submission the wizard is simply the wrong screen: render the
  // read-only record instead of an editor whose Continue button the server
  // would reject.
  if (isApplicationLocked(application.state, application.journeyType)) {
    return <SubmittedApplicationView application={application} rto={rto} documents={documents} />;
  }

  const requiredDocsReady = documents.filter((d) => d.required).every((d) => d.status === "ready");
  const licenceValid = Boolean(vehicleType) && Boolean(locRtoId);
  const reviewComplete = Boolean(personal.fullName && application.vehicleType && rto);
  const isRenewal = application.journeyType === "RENEW_LICENSE";
  const stepperLabels = isRenewal
    ? STEP_KEYS.slice(2).map((k) => t(k))
    : STEP_KEYS.map((k) => t(k));
  const stepperCurrent = isRenewal ? (step === 3 ? 1 : 2) : step;

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-2xl font-bold text-[var(--color-text)] sm:text-3xl">
        {t(isRenewal ? "application.renew.title" : "application.title")}
      </h1>
      <div className="mt-6">
        <MiniStepper labels={stepperLabels} current={stepperCurrent} />
      </div>

      {step === 1 && (
        <div className="mt-8 flex flex-col gap-5">
          <Field
            id="fullName"
            label={t("application.field.fullName")}
            helper={t("application.helper.fullName")}
            value={personal.fullName ?? ""}
            error={errors.fullName}
            onChange={(v) => setPersonal((p) => ({ ...p, fullName: v }))}
            onEnter={savePersonal}
            placeholder="Aarav Sharma"
          />
          <Field
            id="dob"
            label={t("application.field.dob")}
            type="date"
            value={personal.dob ?? ""}
            error={errors.dob}
            onChange={(v) => setPersonal((p) => ({ ...p, dob: v }))}
            onEnter={savePersonal}
          />
          <Field
            id="mobile"
            label={t("application.field.mobile")}
            helper={t("application.helper.mobile")}
            type="tel"
            value={personal.mobile ?? ""}
            error={errors.mobile}
            onChange={(v) => setPersonal((p) => ({ ...p, mobile: v }))}
            onEnter={savePersonal}
            placeholder="98765 00000"
          />
          <Field
            id="address"
            label={t("application.field.address")}
            value={personal.address ?? ""}
            error={errors.address}
            onChange={(v) => setPersonal((p) => ({ ...p, address: v }))}
            placeholder="Demo Road, Pune"
            multiline
          />
          <div className="flex gap-3">
            <Button onClick={savePersonal}>{t("application.continue")}</Button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="mt-8 flex flex-col gap-6">
          <div>
            <p className="mb-2 text-sm font-semibold text-[var(--color-text)]">{t("onboarding.vehicle.title")}</p>
            <div className="grid grid-cols-3 gap-3">
              {VEHICLE_OPTIONS.map(({ value, icon: Icon, titleKey }) => (
                <SelectableCard
                  key={value}
                  selected={vehicleType === value}
                  onClick={() => setVehicleType(value)}
                  className="flex flex-col items-center gap-2 !p-3 text-center"
                >
                  <Icon
                    size={24}
                    color={vehicleType === value ? "var(--color-primary)" : "var(--color-text-secondary)"}
                    aria-hidden="true"
                  />
                  <span className="text-sm font-semibold text-[var(--color-text)]">{t(titleKey)}</span>
                </SelectableCard>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold text-[var(--color-text)]">{t("onboarding.location.rto")}</p>
            <LocationPicker
              value={{ state: locState, district: locDistrict, rtoId: locRtoId }}
              onChange={({ state, district, rtoId }) => {
                setLocState(state);
                setLocDistrict(district);
                setLocRtoId(rtoId);
              }}
            />
          </div>

          <div className="flex gap-3">
            <Button variant="secondary" onClick={() => setStep(1)}>
              {t("application.back")}
            </Button>
            <Button onClick={saveLicence} disabled={!licenceValid || savingLicence}>
              {t("application.continue")}
            </Button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="mt-8 flex flex-col gap-4">
          {documents.map((doc) => (
            <div
              key={doc.id}
              className="flex items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
            >
              <span className="font-medium text-[var(--color-text)]">{t(doc.titleKey)}</span>
              {doc.status === "ready" ? (
                <span className="flex items-center gap-1.5 text-sm font-semibold text-[var(--color-success)]">
                  <CheckCircle2 size={16} aria-hidden="true" />
                  {t("documents.ready")}
                </span>
              ) : (
                <span className="text-sm font-semibold text-[var(--color-warning)]">
                  {t("documents.required")}
                </span>
              )}
            </div>
          ))}
          {!requiredDocsReady && (
            <StatusBanner kind="warning">
              <button
                type="button"
                onClick={() => router.push("/documents")}
                className="font-semibold underline"
              >
                {t("documents.title")}
              </button>
            </StatusBanner>
          )}
          <div className="flex gap-3">
            <Button variant="secondary" onClick={() => (isRenewal ? router.push("/journey/renewal") : setStep(2))}>
              {t("application.back")}
            </Button>
            <Button onClick={() => setStep(4)} disabled={!requiredDocsReady}>
              {t("application.continue")}
            </Button>
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="mt-8 flex flex-col gap-4">
          <h2 className="sr-only">{t("review.title")}</h2>
          <ReviewSection title={t("review.section.personal")} onEdit={() => (isRenewal ? router.push("/journey/renewal") : setStep(1))}>
            <p className="text-[var(--color-text)]">{personal.fullName}</p>
            <p className="text-[var(--color-text-secondary)]">{personal.dob}</p>
            <p className="text-[var(--color-text-secondary)]">{personal.mobile}</p>
            <p className="text-[var(--color-text-secondary)]">{personal.address}</p>
          </ReviewSection>
          {application.journeyType === "RENEW_LICENSE" && application.renewalDetails && (
            <ReviewSection title={t("review.section.existingLicence")} onEdit={() => router.push("/journey/renewal")}>
              <p className="text-[var(--color-text)] break-all">{application.renewalDetails.licenceNumber}</p>
              <p className="text-[var(--color-text-secondary)]">
                {t("renewal.field.expiry")}: {application.renewalDetails.expiryDate}
              </p>
            </ReviewSection>
          )}
          <ReviewSection title={t("review.section.licence")} onEdit={() => (isRenewal ? router.push("/journey/renewal") : setStep(2))}>
            <p className="text-[var(--color-text)]">
              {application.vehicleType ? t(`onboarding.vehicle.${application.vehicleType}.title`) : "—"}
            </p>
          </ReviewSection>
          <ReviewSection title={t("review.section.location")} onEdit={() => (isRenewal ? router.push("/journey/renewal") : setStep(2))}>
            <p className="text-[var(--color-text)]">{rto ? rto.name : "—"}</p>
            {rto && (
              <p className="text-[var(--color-text-secondary)]">
                {rto.district}, {rto.state}
              </p>
            )}
          </ReviewSection>
          <ReviewSection title={t("review.section.documents")} onEdit={() => setStep(3)}>
            <p className="text-[var(--color-success)]">
              {documents.filter((d) => d.status === "ready").length}/{documents.length}{" "}
              {t("documents.ready").toLowerCase()}
            </p>
          </ReviewSection>

          {!reviewComplete && (
            <div className="flex flex-col gap-3">
              <StatusBanner kind="warning">{t("application.error.staleSession")}</StatusBanner>
              <Button variant="secondary" onClick={handleSync} disabled={syncing}>
                {syncing ? t("application.syncing") : t("application.sync")}
              </Button>
            </div>
          )}

          {submitError && (
            <div className="flex flex-col gap-3">
              <StatusBanner kind="error">{submitError}</StatusBanner>
              {submitError === t("application.error.staleSession") && (
                <Button variant="secondary" onClick={handleSync} disabled={syncing}>
                  {syncing ? t("application.syncing") : t("application.sync")}
                </Button>
              )}
            </div>
          )}

          <div className="flex gap-3">
            <Button variant="secondary" onClick={() => setStep(3)}>
              {t("application.back")}
            </Button>
            <Button onClick={handleSubmit} disabled={submitting || !reviewComplete}>
              {t("review.submit")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({
  id,
  label,
  helper,
  value,
  error,
  onChange,
  onEnter,
  placeholder,
  type = "text",
  multiline,
}: {
  id: string;
  label: string;
  helper?: string;
  value: string;
  error?: string;
  onChange: (v: string) => void;
  onEnter?: () => void;
  placeholder?: string;
  type?: string;
  multiline?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold text-[var(--color-text)]">
        {label}
      </label>
      {helper && <p className="mb-2 text-xs text-[var(--color-text-secondary)]">{helper}</p>}
      {multiline ? (
        <textarea
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={3}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className="w-full rounded-lg border border-[var(--color-border)] bg-white px-3 py-2.5 text-base text-[var(--color-text)]"
        />
      ) : (
        <input
          id={id}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onEnter ? onEnterAdvance(onEnter) : undefined}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className="touch-target w-full rounded-lg border border-[var(--color-border)] bg-white px-3 py-2.5 text-base text-[var(--color-text)]"
        />
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1 text-sm font-medium text-[var(--color-error)]">
          {error}
        </p>
      )}
    </div>
  );
}

function ReviewSection({
  title,
  onEdit,
  children,
}: {
  title: string;
  onEdit: () => void;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-[var(--color-text)]">{title}</h3>
        <button type="button" onClick={onEdit} className="text-sm font-semibold text-[var(--color-primary)] underline">
          {t("review.edit")}
        </button>
      </div>
      <div className="mt-2 space-y-0.5 text-sm">{children}</div>
    </div>
  );
}

// Account-only: this screen reads or builds an application. The matching API
// routes reject unauthenticated calls independently — this wrapper just
// means the citizen lands on "Sign in to continue" instead of an error.
export default function ApplicationPage() {
  return (
    <RequireAuth>
      <ApplicationPageContent />
    </RequireAuth>
  );
}
