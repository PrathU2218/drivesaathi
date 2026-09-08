import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthenticatedApplication } from "@/lib/currentApplication";
import { MockDocumentService } from "@/lib/services/documentService";
import { askForJson, isAiConfigured } from "@/lib/ai/client";
import {
  AI_EXCLUDED_DOCUMENT_IDS,
  DOCUMENT_ASSIST_SYSTEM,
  buildDocumentAssistPrompt,
  sanitizeDocumentSuggestions,
} from "@/lib/ai/documentAssist";

const bodySchema = z.object({ text: z.string().min(3).max(1000) });

// Suggestions only. This route never marks a document ready — the citizen
// still confirms each one through the existing POST /api/documents, which
// remains the single deterministic path into DOCUMENTS_READY.
export async function POST(req: NextRequest) {
  const auth = await requireAuthenticatedApplication();
  if (!auth.ok) return auth.response;
  const { sessionId } = auth.resolved;

  const json = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Tell us in a sentence or two what documents you have." }, { status: 400 });
  }

  if (!isAiConfigured()) {
    // Not an error the citizen caused, so not an error the citizen sees as
    // a failure — the checklist itself still works exactly as before.
    return NextResponse.json({ suggestions: [], available: false });
  }

  const checklist = MockDocumentService.checklistFor(sessionId);
  const candidates = checklist.filter(
    (doc) => doc.status !== "ready" && !AI_EXCLUDED_DOCUMENT_IDS.includes(doc.id)
  );
  if (candidates.length === 0) {
    return NextResponse.json({ suggestions: [], available: true });
  }

  const raw = await askForJson({
    system: DOCUMENT_ASSIST_SYSTEM,
    user: buildDocumentAssistPrompt({
      text: parsed.data.text,
      // Keys, not translated labels: the model matches against stable ids
      // and a short English description, while the UI renders whichever
      // language the citizen is reading in.
      items: candidates.map((doc) => ({ id: doc.id, label: doc.id.replace("doc-", "") })),
    }),
  });

  const suggestions = sanitizeDocumentSuggestions(
    raw,
    candidates.map((doc) => doc.id)
  );
  return NextResponse.json({ suggestions, available: true });
}
