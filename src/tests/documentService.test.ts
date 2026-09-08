import { describe, it, expect } from "vitest";
import { randomUUID } from "crypto";
import { MockDocumentService } from "@/lib/services/documentService";

describe("MockDocumentService", () => {
  it("starts every document as pending for a new session", () => {
    const session = randomUUID();
    const docs = MockDocumentService.checklistFor(session);
    expect(docs.every((d) => d.status === "pending")).toBe(true);
    expect(MockDocumentService.allRequiredReady(session)).toBe(false);
  });

  it("marks a single document ready without affecting others", () => {
    const session = randomUUID();
    const docs = MockDocumentService.markReady(session, "doc-identity");
    const identity = docs.find((d) => d.id === "doc-identity");
    const address = docs.find((d) => d.id === "doc-address");
    expect(identity?.status).toBe("ready");
    expect(address?.status).toBe("pending");
  });

  it("allRequiredReady becomes true only once every required doc is ready (optional docs don't count)", () => {
    const session = randomUUID();
    const requiredIds = MockDocumentService.checklistFor(session)
      .filter((d) => d.required)
      .map((d) => d.id);

    for (const id of requiredIds.slice(0, -1)) {
      MockDocumentService.markReady(session, id);
      expect(MockDocumentService.allRequiredReady(session)).toBe(false);
    }
    MockDocumentService.markReady(session, requiredIds[requiredIds.length - 1]);
    expect(MockDocumentService.allRequiredReady(session)).toBe(true);
  });
});
