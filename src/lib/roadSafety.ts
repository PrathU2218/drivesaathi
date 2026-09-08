// Road & traffic safety content model.
//
// Six topics, not twelve: this section exists to reinforce the product idea
// ("help me understand what I need to know"), not to become a content
// library. Each topic is also mapped to a moment in the journey where it is
// actually useful — see contextualTopicFor() — so the guidance reaches the
// citizen when it matters instead of only sitting behind a nav link.
//
// Accuracy: content is behavioural guidance grounded in the Motor Vehicles
// Act and standard Indian road-safety practice. It deliberately avoids
// quoting penalty amounts and state-specific procedures, which vary and go
// stale, and every screen frames this as educational guidance rather than
// legal advice. No statistics are cited, because a made-up number in a
// safety context is worse than no number.

import type { Application, VehicleType } from "@/types";

export interface RoadSafetyTopic {
  id: string;
  icon: "signs" | "helmet" | "seatbelt" | "gauge" | "overtake" | "alert";
  titleKey: string;
  summaryKey: string;
  doKeys: string[];
  dontKeys: string[];
  whyKey: string;
}

export const ROAD_SAFETY_TOPICS: RoadSafetyTopic[] = [
  {
    id: "signals-signs",
    icon: "signs",
    titleKey: "safety.signals.title",
    summaryKey: "safety.signals.summary",
    doKeys: ["safety.signals.do1", "safety.signals.do2", "safety.signals.do3"],
    dontKeys: ["safety.signals.dont1", "safety.signals.dont2"],
    whyKey: "safety.signals.why",
  },
  {
    id: "two-wheeler",
    icon: "helmet",
    titleKey: "safety.twoWheeler.title",
    summaryKey: "safety.twoWheeler.summary",
    doKeys: ["safety.twoWheeler.do1", "safety.twoWheeler.do2", "safety.twoWheeler.do3"],
    dontKeys: ["safety.twoWheeler.dont1", "safety.twoWheeler.dont2"],
    whyKey: "safety.twoWheeler.why",
  },
  {
    id: "seat-belts",
    icon: "seatbelt",
    titleKey: "safety.seatBelts.title",
    summaryKey: "safety.seatBelts.summary",
    doKeys: ["safety.seatBelts.do1", "safety.seatBelts.do2", "safety.seatBelts.do3"],
    dontKeys: ["safety.seatBelts.dont1", "safety.seatBelts.dont2"],
    whyKey: "safety.seatBelts.why",
  },
  {
    id: "speed-distance",
    icon: "gauge",
    titleKey: "safety.speed.title",
    summaryKey: "safety.speed.summary",
    doKeys: ["safety.speed.do1", "safety.speed.do2", "safety.speed.do3"],
    dontKeys: ["safety.speed.dont1", "safety.speed.dont2"],
    whyKey: "safety.speed.why",
  },
  {
    id: "overtaking",
    icon: "overtake",
    titleKey: "safety.overtaking.title",
    summaryKey: "safety.overtaking.summary",
    doKeys: ["safety.overtaking.do1", "safety.overtaking.do2", "safety.overtaking.do3"],
    dontKeys: ["safety.overtaking.dont1", "safety.overtaking.dont2"],
    whyKey: "safety.overtaking.why",
  },
  {
    id: "emergency",
    icon: "alert",
    titleKey: "safety.emergency.title",
    summaryKey: "safety.emergency.summary",
    doKeys: ["safety.emergency.do1", "safety.emergency.do2", "safety.emergency.do3"],
    dontKeys: ["safety.emergency.dont1", "safety.emergency.dont2"],
    whyKey: "safety.emergency.why",
  },
];

export function topicById(id: string): RoadSafetyTopic | undefined {
  return ROAD_SAFETY_TOPICS.find((topic) => topic.id === id);
}

function vehicleTopicId(vehicleType?: VehicleType): string {
  if (vehicleType === "motorcycle") return "two-wheeler";
  if (vehicleType === "car") return "seat-belts";
  return "two-wheeler";
}

// Which single topic is worth surfacing right now, given where the citizen
// is. Deterministic and journey-aware; returns exactly one topic so the
// journey screens never grow a competing wall of content.
export function contextualTopicFor(application: Pick<Application, "state" | "journeyType" | "vehicleType">):
  | RoadSafetyTopic
  | undefined {
  const { state, journeyType, vehicleType } = application;

  if (journeyType === "RENEW_LICENSE") {
    // A renewing driver already drives. The useful reminder is the one most
    // drivers get wrong over time, not the learner's-test material.
    if (state === "APPOINTMENT_BOOKED" || state === "LICENCE_ISSUED") return topicById("speed-distance");
    return topicById(vehicleTopicId(vehicleType));
  }

  switch (state) {
    case "PAYMENT_COMPLETE":
    case "APPOINTMENT_BOOKED":
    case "TEST_PENDING":
      // Immediately before the learner's/driving test: signs and signals.
      return topicById("signals-signs");
    case "TEST_COMPLETED":
    case "LICENCE_ISSUED":
      // Newly licensed: the habits that matter on day one.
      return topicById(vehicleTopicId(vehicleType));
    default:
      return topicById(vehicleTopicId(vehicleType));
  }
}
