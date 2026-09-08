import { getDb, persistDb, documentChecklistFor } from "@/lib/db";
import type { DocumentItem } from "@/types";

// MockDocumentService — personalized checklist. Readiness is tracked per
// session in the shared, file-persisted store (getDb().documentReadiness)
// so "Mark as ready" survives a dev-server restart, not just a page reload.
export const MockDocumentService = {
  checklistFor(sessionId: string): DocumentItem[] {
    const ready = getDb().documentReadiness.get(sessionId) ?? new Set<string>();
    return documentChecklistFor().map((doc) => ({
      ...doc,
      status: ready.has(doc.id) ? "ready" : "pending",
    }));
  },

  markReady(sessionId: string, documentId: string): DocumentItem[] {
    const db = getDb();
    const ready = db.documentReadiness.get(sessionId) ?? new Set<string>();
    ready.add(documentId);
    db.documentReadiness.set(sessionId, ready);
    persistDb();
    return this.checklistFor(sessionId);
  },

  allRequiredReady(sessionId: string): boolean {
    const list = this.checklistFor(sessionId);
    return list.filter((d) => d.required).every((d) => d.status === "ready");
  },
};
