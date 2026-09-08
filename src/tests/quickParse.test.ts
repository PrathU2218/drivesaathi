import { describe, it, expect } from "vitest";
import { parseQuickCheck } from "@/lib/quickParse";

const STATES = ["Maharashtra", "Gujarat", "Karnataka", "Delhi", "Bihar", "Tamil Nadu", "Uttar Pradesh"];

describe("parseQuickCheck", () => {
  it("parses vehicle, age, and state from a well-formed sentence", () => {
    const result = parseQuickCheck("I'm 19, I want a car licence in Gujarat", STATES);
    expect(result).toEqual({ vehicleType: "car", age: 19, state: "Gujarat" });
  });

  it("recognizes common motorcycle synonyms", () => {
    for (const word of ["bike", "scooter", "scooty", "two-wheeler", "motorcycle"]) {
      const result = parseQuickCheck(`I want a ${word} licence`, STATES);
      expect(result.vehicleType).toBe("motorcycle");
    }
  });

  it("detects 'both' when the sentence says so explicitly", () => {
    const result = parseQuickCheck("I want both car and bike licences", STATES);
    expect(result.vehicleType).toBe("both");
  });

  it("detects 'both' implicitly when car and bike are both mentioned without the word 'both'", () => {
    const result = parseQuickCheck("I want a car and a motorcycle licence", STATES);
    expect(result.vehicleType).toBe("both");
  });

  it("prefers a longer state name over a shorter substring match", () => {
    const result = parseQuickCheck("I live in Uttar Pradesh", STATES);
    expect(result.state).toBe("Uttar Pradesh");
  });

  it("returns nulls for a sentence with none of the three pieces of information", () => {
    const result = parseQuickCheck("I need help please", STATES);
    expect(result).toEqual({ vehicleType: null, age: null, state: null });
  });

  it("ignores an out-of-range number as an age", () => {
    const result = parseQuickCheck("RTO code 200 in Bihar", STATES);
    expect(result.age).toBeNull();
  });

  it("picks the first plausible age when multiple numbers appear", () => {
    const result = parseQuickCheck("I am 17 years old, pin code 395007", STATES);
    expect(result.age).toBe(17);
  });
});
