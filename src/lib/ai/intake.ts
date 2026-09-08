// Feature C — free-text / multilingual intake for the quick check.
//
// Scope note, honestly: quickParse.ts already handles the common English
// phrasing offline. This exists for the cases it cannot reach — Hindi,
// Hinglish, and roundabout phrasing ("main agle mahine 18 ka ho jaunga").
// It runs SECOND: the deterministic parser goes first and the model is only
// asked to fill fields that came back null, so a missing API key, a timeout
// or a bad response degrades to exactly today's behaviour rather than to a
// broken screen.
//
// Nothing here decides anything. The extracted values land in the same
// editable form fields the citizen already reviews and corrects before
// continuing, and eligibility is still computed server-side from those
// confirmed values.

import type { VehicleType } from "@/types";
import { parseQuickCheck, type QuickParseResult } from "@/lib/quickParse";

export const INTAKE_SYSTEM = [
  "You extract three fields from a sentence written by someone in India about getting a driving licence.",
  "The sentence may be in English, Hindi, or a mix (Hinglish), in either script.",
  "Extract only what is explicitly stated. Use null for anything not clearly stated — guessing is worse than null.",
  "Never infer eligibility, never comment, never add fields.",
  'Reply with JSON only, no prose and no code fence: {"vehicleType":"motorcycle"|"car"|"both"|null,"age":number|null,"state":string|null}',
].join(" ");

export function buildIntakePrompt(params: { text: string; knownStates: string[] }): string {
  return [
    `Valid states (use one of these exactly, or null): ${params.knownStates.join(", ")}`,
    "",
    "Sentence:",
    params.text.slice(0, 500),
  ].join("\n");
}

// Deterministic gate. An out-of-range age, an unknown state or an invented
// vehicle category is dropped rather than shown.
export function sanitizeIntake(raw: unknown, knownStates: string[]): QuickParseResult {
  const obj = (raw ?? {}) as Record<string, unknown>;

  const vehicleType: VehicleType | null =
    obj.vehicleType === "motorcycle" || obj.vehicleType === "car" || obj.vehicleType === "both"
      ? obj.vehicleType
      : null;

  const ageValue = typeof obj.age === "number" ? obj.age : Number.NaN;
  const age = Number.isInteger(ageValue) && ageValue > 0 && ageValue < 120 ? ageValue : null;

  const state =
    typeof obj.state === "string"
      ? (knownStates.find((s) => s.toLowerCase() === obj.state!.toString().toLowerCase()) ?? null)
      : null;

  return { vehicleType, age, state };
}

// The deterministic result always wins where it found something. AI only
// fills gaps, so it can never overwrite a value the offline parser was
// confident about.
export function mergeIntake(deterministic: QuickParseResult, assisted: QuickParseResult): QuickParseResult {
  return {
    vehicleType: deterministic.vehicleType ?? assisted.vehicleType,
    age: deterministic.age ?? assisted.age,
    state: deterministic.state ?? assisted.state,
  };
}

export function fieldsFilledByAi(
  deterministic: QuickParseResult,
  merged: QuickParseResult
): { vehicleType: boolean; age: boolean; state: boolean } {
  return {
    vehicleType: !deterministic.vehicleType && Boolean(merged.vehicleType),
    age: !deterministic.age && Boolean(merged.age),
    state: !deterministic.state && Boolean(merged.state),
  };
}

export { parseQuickCheck };
