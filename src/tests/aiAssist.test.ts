import { describe, it, expect } from "vitest";
import {
  AI_EXCLUDED_DOCUMENT_IDS,
  buildDocumentAssistPrompt,
  sanitizeDocumentSuggestions,
} from "@/lib/ai/documentAssist";
import { fieldsFilledByAi, mergeIntake, sanitizeIntake } from "@/lib/ai/intake";
import { parseQuickCheck } from "@/lib/quickParse";
import { isAiConfigured } from "@/lib/ai/client";

const CHECKLIST = ["doc-identity", "doc-address", "doc-age", "doc-photo", "doc-medical"];

describe("document suggestion sanitizer — the gate between the model and the citizen", () => {
  it("keeps only ids that exist on the real checklist", () => {
    const raw = {
      suggestions: [
        { documentId: "doc-address", matchedText: "electricity bill", confidence: "likely" },
        { documentId: "doc-invented", matchedText: "something", confidence: "likely" },
      ],
    };
    const out = sanitizeDocumentSuggestions(raw, CHECKLIST);
    expect(out.map((s) => s.documentId)).toEqual(["doc-address"]);
  });

  it("never lets a suggestion touch the medical certificate — that rule is age-driven and deterministic", () => {
    const raw = { suggestions: [{ documentId: "doc-medical", matchedText: "old report", confidence: "likely" }] };
    expect(sanitizeDocumentSuggestions(raw, CHECKLIST)).toEqual([]);
    expect(AI_EXCLUDED_DOCUMENT_IDS).toContain("doc-medical");
  });

  it("drops entries with an invalid or missing confidence", () => {
    const raw = {
      suggestions: [
        { documentId: "doc-identity", matchedText: "passport", confidence: "certain" },
        { documentId: "doc-age", matchedText: "marksheet" },
      ],
    };
    expect(sanitizeDocumentSuggestions(raw, CHECKLIST)).toEqual([]);
  });

  it("collapses duplicate suggestions for the same item", () => {
    const raw = {
      suggestions: [
        { documentId: "doc-identity", matchedText: "passport", confidence: "likely" },
        { documentId: "doc-identity", matchedText: "voter id", confidence: "possible" },
      ],
    };
    expect(sanitizeDocumentSuggestions(raw, CHECKLIST)).toHaveLength(1);
  });

  it("truncates over-long matched text rather than rendering it", () => {
    const raw = {
      suggestions: [{ documentId: "doc-photo", matchedText: "x".repeat(500), confidence: "likely" }],
    };
    expect(sanitizeDocumentSuggestions(raw, CHECKLIST)[0].matchedText.length).toBeLessThanOrEqual(120);
  });

  it("returns nothing for garbage, prose, null or a non-array payload", () => {
    for (const raw of [null, undefined, "sure, here you go", { suggestions: "doc-identity" }, {}]) {
      expect(sanitizeDocumentSuggestions(raw, CHECKLIST)).toEqual([]);
    }
  });

  it("only ever offers the model ids it is allowed to use", () => {
    const prompt = buildDocumentAssistPrompt({
      text: "I have a passport",
      items: [{ id: "doc-identity", label: "identity" }],
    });
    expect(prompt).toContain("doc-identity");
    expect(prompt).not.toContain("doc-medical");
  });
});

describe("intake sanitizer", () => {
  const STATES = ["Maharashtra", "Karnataka", "Delhi"];

  it("accepts a well-formed extraction", () => {
    expect(sanitizeIntake({ vehicleType: "car", age: 22, state: "Karnataka" }, STATES)).toEqual({
      vehicleType: "car",
      age: 22,
      state: "Karnataka",
    });
  });

  it("matches a state case-insensitively but never invents one", () => {
    expect(sanitizeIntake({ state: "karnataka" }, STATES).state).toBe("Karnataka");
    expect(sanitizeIntake({ state: "Wakanda" }, STATES).state).toBeNull();
  });

  it("rejects an out-of-range or non-integer age", () => {
    expect(sanitizeIntake({ age: 0 }, STATES).age).toBeNull();
    expect(sanitizeIntake({ age: 500 }, STATES).age).toBeNull();
    expect(sanitizeIntake({ age: 21.5 }, STATES).age).toBeNull();
    expect(sanitizeIntake({ age: "twenty" }, STATES).age).toBeNull();
  });

  it("rejects an invented vehicle category", () => {
    expect(sanitizeIntake({ vehicleType: "truck" }, STATES).vehicleType).toBeNull();
  });

  it("returns all-null for garbage rather than throwing", () => {
    expect(sanitizeIntake(null, STATES)).toEqual({ vehicleType: null, age: null, state: null });
    expect(sanitizeIntake("nope", STATES)).toEqual({ vehicleType: null, age: null, state: null });
  });
});

describe("deterministic-first merge", () => {
  const STATES = ["Maharashtra", "Karnataka"];

  it("never lets the model overwrite a value the offline parser already found", () => {
    const deterministic = parseQuickCheck("I want to ride a bike, I'm 19, in Maharashtra", STATES);
    expect(deterministic.vehicleType).toBe("motorcycle");
    const merged = mergeIntake(deterministic, { vehicleType: "car", age: 45, state: "Karnataka" });
    expect(merged).toEqual(deterministic);
  });

  it("fills only the gaps the offline parser left", () => {
    const deterministic = parseQuickCheck("I am 19", STATES);
    expect(deterministic.vehicleType).toBeNull();
    const merged = mergeIntake(deterministic, { vehicleType: "car", age: 99, state: "Karnataka" });
    expect(merged).toEqual({ vehicleType: "car", age: 19, state: "Karnataka" });
  });

  it("reports exactly which fields the assistant supplied, so the UI can flag them", () => {
    const deterministic = { vehicleType: "car" as const, age: null, state: null };
    const merged = mergeIntake(deterministic, { vehicleType: "motorcycle", age: 30, state: "Karnataka" });
    expect(fieldsFilledByAi(deterministic, merged)).toEqual({ vehicleType: false, age: true, state: true });
  });
});

describe("degradation without an API key", () => {
  it("reports itself as unconfigured in the test environment", () => {
    // No ANTHROPIC_API_KEY here — the routes must take their offline path,
    // which is what keeps the app fully demoable on a fresh clone.
    expect(isAiConfigured()).toBe(Boolean(process.env.ANTHROPIC_API_KEY));
  });
});
