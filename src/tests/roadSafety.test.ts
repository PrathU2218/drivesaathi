import { describe, it, expect } from "vitest";
import en from "@/lib/i18n/en";
import hi from "@/lib/i18n/hi";
import { ROAD_SAFETY_TOPICS, contextualTopicFor, topicById } from "@/lib/roadSafety";

describe("road safety content", () => {
  it("stays a focused set of topics rather than a content library", () => {
    expect(ROAD_SAFETY_TOPICS.length).toBeGreaterThanOrEqual(5);
    expect(ROAD_SAFETY_TOPICS.length).toBeLessThanOrEqual(6);
  });

  it("has unique ids and at least one do and one don't per topic", () => {
    const ids = ROAD_SAFETY_TOPICS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const topic of ROAD_SAFETY_TOPICS) {
      expect(topic.doKeys.length).toBeGreaterThan(0);
      expect(topic.dontKeys.length).toBeGreaterThan(0);
    }
  });

  it("resolves every content key in English", () => {
    for (const topic of ROAD_SAFETY_TOPICS) {
      for (const key of [topic.titleKey, topic.summaryKey, topic.whyKey, ...topic.doKeys, ...topic.dontKeys]) {
        expect(en[key], `missing en key ${key}`).toBeTruthy();
      }
    }
  });

  it("resolves every content key in Hindi", () => {
    for (const topic of ROAD_SAFETY_TOPICS) {
      for (const key of [topic.titleKey, topic.summaryKey, topic.whyKey, ...topic.doKeys, ...topic.dontKeys]) {
        expect(hi[key], `missing hi key ${key}`).toBeTruthy();
        expect(hi[key]).not.toBe(en[key]);
      }
    }
  });

  it("keeps the English and Hindi dictionaries at full parity", () => {
    expect(Object.keys(en).filter((k) => !(k in hi))).toEqual([]);
    expect(Object.keys(hi).filter((k) => !(k in en))).toEqual([]);
  });

  it("frames itself as guidance, not legal advice", () => {
    expect(en["safety.disclaimer"]).toMatch(/not legal advice/i);
  });
});

describe("contextual surfacing", () => {
  it("shows signs and signals right before a new applicant's test", () => {
    const topic = contextualTopicFor({
      state: "APPOINTMENT_BOOKED",
      journeyType: "NEW_LICENSE",
      vehicleType: "car",
    });
    expect(topic?.id).toBe("signals-signs");
  });

  it("matches the topic to the vehicle a new licence holder will drive", () => {
    expect(
      contextualTopicFor({ state: "LICENCE_ISSUED", journeyType: "NEW_LICENSE", vehicleType: "motorcycle" })?.id
    ).toBe("two-wheeler");
    expect(contextualTopicFor({ state: "LICENCE_ISSUED", journeyType: "NEW_LICENSE", vehicleType: "car" })?.id).toBe(
      "seat-belts"
    );
  });

  it("never shows learner's-test material to someone renewing at the RTO stage", () => {
    const topic = contextualTopicFor({
      state: "APPOINTMENT_BOOKED",
      journeyType: "RENEW_LICENSE",
      vehicleType: "car",
    });
    expect(topic?.id).toBe("speed-distance");
  });

  it("always returns a topic that actually exists", () => {
    for (const state of ["STARTED", "DOCUMENTS_READY", "PAYMENT_COMPLETE", "LICENCE_ISSUED"] as const) {
      const topic = contextualTopicFor({ state, journeyType: "NEW_LICENSE", vehicleType: undefined });
      expect(topic).toBeDefined();
      expect(topicById(topic!.id)).toBeDefined();
    }
  });
});
