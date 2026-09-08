"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n";
import { api } from "@/lib/api-client";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { StepHeader } from "@/components/journey/StepHeader";
import { StickyActionBar } from "@/components/journey/StickyActionBar";
import { LocationPicker } from "@/components/journey/LocationPicker";
import { Card, SelectableCard } from "@/components/ui/Card";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { Spinner } from "@/components/ui/Spinner";
import { isValidRenewalInput } from "@/lib/renewalRules";
import type { DemoLicence } from "@/lib/licence";
import type { VehicleType } from "@/types";

const CATEGORIES: { value: VehicleType; labelKey: string }[] = [
  { value: "motorcycle", labelKey: "onboarding.vehicle.motorcycle.title" },
  { value: "car", labelKey: "onboarding.vehicle.car.title" },
  { value: "both", labelKey: "onboarding.vehicle.both.title" },
];

// Step 1 of the renewal journey: the details printed on the licence the
// citizen already holds. Nothing is verified against any real government
// record, and no Aadhaar or identity number is collected.
//
// Name, date of birth, licence number and validity are never asked for
// twice: when the account already holds a licence this app issued, those
// four facts come straight from it (read-only — see `existingLicence`
// below). Only when there's no such licence on the account (a citizen
// renewing something issued outside this app) do they become editable
// inputs. Category and RTO are always editable either way, since a renewal
// can genuinely change either.
function RenewalDetailsForm() {
  const { t } = useI18n();
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [licenceNumber, setLicenceNumber] = useState("");
  const [dob, setDob] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [vehicleType, setVehicleType] = useState<VehicleType | null>(null);
  const [location, setLocation] = useState({ state: "", district: "", rtoId: "" });
  const [existingLicence, setExistingLicence] = useState<DemoLicence | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [{ application }, { licence }] = await Promise.all([
          api.applications.get(),
          api.licence.get(),
        ]);
        if (cancelled) return;
        setExistingLicence(licence);

        if (licence) {
          // The account already holds a licence this app issued — those are
          // established facts, not something to ask for again.
          setFullName(licence.holderName);
          setDob(licence.dob ?? "");
          setLicenceNumber(licence.licenceNumber);
          setExpiryDate(licence.validUntilDate);
        } else {
          // No existing digital licence on this account. Resume whatever was
          // already saved to this renewal draft, if the citizen left and
          // came back; otherwise it's genuine manual entry.
          setFullName(application.personalDetails?.fullName ?? "");
          setDob(application.renewalDetails?.dob ?? application.personalDetails?.dob ?? "");
          setLicenceNumber(application.renewalDetails?.licenceNumber ?? "");
          setExpiryDate(application.renewalDetails?.expiryDate ?? "");
        }

        // Category and RTO stay editable regardless, but are still seeded
        // from whatever the account already knows.
        const seedVehicle =
          application.renewalDetails?.vehicleType ?? application.vehicleType ?? (licence?.category as VehicleType | undefined) ?? null;
        if (seedVehicle) setVehicleType(seedVehicle);

        const seedRtoId = application.rtoId ?? licence?.rtoId ?? "";
        if (seedRtoId) {
          // The LocationPicker needs state/district to show the cascading
          // selects correctly, not just the RTO id — same pattern as the
          // main application form's licence/location step.
          const { rto } = await api.rtos.byId(seedRtoId);
          if (!cancelled) {
            setLocation(rto ? { state: rto.state, district: rto.district, rtoId: seedRtoId } : { state: "", district: "", rtoId: seedRtoId });
          }
        }
      } catch {
        // A read failure here just means an empty form, which is recoverable.
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const complete =
    Boolean(fullName.trim()) &&
    isValidRenewalInput({ licenceNumber, dob, expiryDate, vehicleType: vehicleType ?? undefined }) &&
    Boolean(location.rtoId);

  async function handleContinue() {
    if (!complete || !vehicleType) return;
    setSaving(true);
    setError(null);
    try {
      await api.applications.setJourney("RENEW_LICENSE");
      await api.applications.saveDraft({
        // dob is saved on personalDetails too (not just renewalDetails) since
        // that's what submit()'s age check reads — needed for a renewal that
        // has no prior app-issued licence to have carried it forward already.
        personalDetails: { fullName, dob },
        renewalDetails: { licenceNumber, dob, expiryDate, vehicleType },
        rtoId: location.rtoId,
      });
      await api.applications.advance("PROFILE_COMPLETE");
      router.push("/journey/renewal/eligibility");
    } catch (e) {
      setError(e instanceof Error ? e.message : t("common.error.generic"));
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "mt-1 w-full rounded-lg border border-[var(--color-border)] bg-white px-3 py-2.5 text-base text-[var(--color-text)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]";

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <Spinner label={t("common.loading")} />
      </div>
    );
  }

  return (
    <div className="pb-28">
      <StepHeader current={1} total={4} backHref="/journey/select-service" />
      <div className="mx-auto max-w-2xl px-4 py-8">
        <h1 className="text-2xl font-bold text-[var(--color-text)] sm:text-3xl">{t("renewal.details.title")}</h1>
        <p className="mt-2 text-[var(--color-text-secondary)]">{t("renewal.details.subtitle")}</p>

        {existingLicence && (
          <Card className="mt-4">
            <p className="text-sm font-semibold text-[var(--color-text)]">{t("renewal.known.title")}</p>
            <dl className="mt-3 flex flex-col gap-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--color-text-secondary)]">{t("licence.field.name")}</dt>
                <dd className="font-semibold text-[var(--color-text)]">{fullName}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--color-text-secondary)]">{t("renewal.field.dob")}</dt>
                <dd className="font-semibold text-[var(--color-text)]">{dob}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--color-text-secondary)]">{t("renewal.field.licenceNumber")}</dt>
                <dd className="break-all font-semibold text-[var(--color-text)]">{licenceNumber}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--color-text-secondary)]">{t("renewal.field.expiry")}</dt>
                <dd className="font-semibold text-[var(--color-text)]">{expiryDate}</dd>
              </div>
            </dl>
            <p className="mt-3 text-sm text-[var(--color-text-secondary)]">{t("renewal.known.editable")}</p>
          </Card>
        )}

        {error && (
          <div className="mt-4">
            <StatusBanner kind="error">{error}</StatusBanner>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-5">
          {/* Name, DOB, licence number and validity are only ever editable
              inputs when the account has no existing digital licence to read
              them from — otherwise they're the read-only card above. */}
          {!existingLicence && (
            <>
              <div>
                <label htmlFor="rn-name" className="text-sm font-semibold text-[var(--color-text)]">
                  {t("application.field.fullName")}
                </label>
                <input
                  id="rn-name"
                  className={inputClass}
                  value={fullName}
                  placeholder="Aarav Sharma"
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="rn-number" className="text-sm font-semibold text-[var(--color-text)]">
                  {t("renewal.field.licenceNumber")}
                </label>
                <input
                  id="rn-number"
                  className={inputClass}
                  value={licenceNumber}
                  placeholder={t("renewal.field.licenceNumber.placeholder")}
                  aria-describedby="rn-number-hint"
                  onChange={(e) => setLicenceNumber(e.target.value)}
                />
                <p id="rn-number-hint" className="mt-1 text-sm text-[var(--color-text-secondary)]">
                  {t("renewal.field.licenceNumber.hint")}
                </p>
              </div>

              <div>
                <label htmlFor="rn-dob" className="text-sm font-semibold text-[var(--color-text)]">
                  {t("renewal.field.dob")}
                </label>
                <input id="rn-dob" type="date" className={inputClass} value={dob} onChange={(e) => setDob(e.target.value)} />
              </div>

              <div>
                <label htmlFor="rn-expiry" className="text-sm font-semibold text-[var(--color-text)]">
                  {t("renewal.field.expiry")}
                </label>
                <input
                  id="rn-expiry"
                  type="date"
                  className={inputClass}
                  value={expiryDate}
                  aria-describedby="rn-expiry-hint"
                  onChange={(e) => setExpiryDate(e.target.value)}
                />
                <p id="rn-expiry-hint" className="mt-1 text-sm text-[var(--color-text-secondary)]">
                  {t("renewal.field.expiry.hint")}
                </p>
              </div>
            </>
          )}

          <fieldset>
            <legend className="text-sm font-semibold text-[var(--color-text)]">{t("renewal.field.category")}</legend>
            <div className="mt-2 flex flex-col gap-3">
              {CATEGORIES.map((c) => (
                <SelectableCard
                  key={c.value}
                  selected={vehicleType === c.value}
                  onClick={() => setVehicleType(c.value)}
                  className="py-4"
                >
                  <span className="text-base font-semibold text-[var(--color-text)]">{t(c.labelKey)}</span>
                </SelectableCard>
              ))}
            </div>
          </fieldset>

          <div>
            <p className="text-sm font-semibold text-[var(--color-text)]">{t("renewal.field.rto")}</p>
            <LocationPicker value={location} onChange={setLocation} />
          </div>
        </div>
      </div>

      <StickyActionBar
        onBack={() => router.push("/journey/select-service")}
        onContinue={handleContinue}
        continueDisabled={!complete || saving}
        continueLabel={saving ? t("common.saving") : t("onboarding.continue")}
      />
    </div>
  );
}

export default function RenewalPage() {
  return (
    <RequireAuth>
      <RenewalDetailsForm />
    </RequireAuth>
  );
}
