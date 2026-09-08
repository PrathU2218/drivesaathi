import type { VehicleType } from "@/types";

export interface QuickParseResult {
  vehicleType: VehicleType | null;
  age: number | null;
  state: string | null;
}

const BIKE_RE = /\b(bike|motorcycle|motor cycle|scooter|scooty|two[- ]?wheeler|2[- ]?wheeler)\b/i;
const CAR_RE = /\b(car|four[- ]?wheeler|4[- ]?wheeler)\b/i;
const BOTH_RE = /\bboth\b/i;

// Deliberately simple, transparent, offline pattern-matching — not a real
// language model. It exists to save a confident typist a few taps, not to
// understand open-ended text. The quick-check screen always shows what was
// (and wasn't) detected and lets the person correct it before continuing.
export function parseQuickCheck(text: string, knownStates: string[]): QuickParseResult {
  const hasBike = BIKE_RE.test(text);
  const hasCar = CAR_RE.test(text);

  let vehicleType: VehicleType | null = null;
  if (BOTH_RE.test(text) && (hasBike || hasCar)) {
    vehicleType = "both";
  } else if (hasBike && hasCar) {
    vehicleType = "both";
  } else if (hasBike) {
    vehicleType = "motorcycle";
  } else if (hasCar) {
    vehicleType = "car";
  }

  let age: number | null = null;
  const numbers = text.match(/\d{1,3}/g);
  if (numbers) {
    const candidate = numbers.map(Number).find((n) => n > 0 && n < 120);
    if (candidate !== undefined) age = candidate;
  }

  let state: string | null = null;
  const lower = text.toLowerCase();
  // Longer state names first, so "Uttar Pradesh" isn't shadowed by a
  // shorter accidental substring match elsewhere in the list.
  const byLength = [...knownStates].sort((a, b) => b.length - a.length);
  for (const s of byLength) {
    if (lower.includes(s.toLowerCase())) {
      state = s;
      break;
    }
  }

  return { vehicleType, age, state };
}
