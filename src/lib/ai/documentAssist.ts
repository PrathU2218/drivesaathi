// Feature B — document-readiness helper.
//
// The citizen describes, in their own words, what papers they actually have.
// The model's only job is to propose which checklist item each one might
// satisfy. It cannot mark anything ready, cannot invent a checklist item,
// and cannot decide a requirement.
//
// Why AI at all: this is the one open-world question in the product. The
// state machine, eligibility bands and renewal rules are all closed sets we
// already solve deterministically and correctly. "Would this particular
// piece of paper work as address proof?" is not enumerable — households
// hold documents no fixed list anticipates.
//
// The medical certificate is deliberately excluded. Whether Form 1A is
// needed is an age-driven deterministic rule (lib/renewalRules.ts) and must
// never be influenced by a suggestion.

export const AI_EXCLUDED_DOCUMENT_IDS = ["doc-medical"];

export interface DocumentSuggestion {
  documentId: string;
  // What the citizen said that led here — shown back to them so the
  // suggestion is auditable rather than magic.
  matchedText: string;
  confidence: "likely" | "possible";
}

export const DOCUMENT_ASSIST_SYSTEM = [
  "You help people in India work out which of their existing documents might satisfy items on a driving-licence document checklist.",
  "You are advisory only. You never confirm that a document is valid, never mention fees, never state law, and never decide eligibility.",
  "If you are unsure, prefer the 'possible' confidence or omit the item entirely. Omitting is always acceptable.",
  "Never suggest an item id that was not given to you.",
  'Reply with JSON only, no prose and no code fence, in the form: {"suggestions":[{"documentId":"...","matchedText":"...","confidence":"likely"|"possible"}]}',
].join(" ");

export function buildDocumentAssistPrompt(params: {
  text: string;
  items: { id: string; label: string }[];
}): string {
  const list = params.items.map((i) => `- ${i.id}: ${i.label}`).join("\n");
  return [
    "Checklist items (use only these ids):",
    list,
    "",
    "What the person says they have:",
    params.text.slice(0, 1000),
  ].join("\n");
}

// Deterministic gate between the model and the citizen. Anything that is not
// an exact, allowed checklist id with a valid confidence is dropped — a
// hallucinated item cannot reach the UI, and duplicates collapse.
export function sanitizeDocumentSuggestions(raw: unknown, allowedIds: string[]): DocumentSuggestion[] {
  const allowed = new Set(allowedIds.filter((id) => !AI_EXCLUDED_DOCUMENT_IDS.includes(id)));
  const list = (raw as { suggestions?: unknown })?.suggestions;
  if (!Array.isArray(list)) return [];

  const seen = new Set<string>();
  const out: DocumentSuggestion[] = [];
  for (const entry of list) {
    if (!entry || typeof entry !== "object") continue;
    const { documentId, matchedText, confidence } = entry as Record<string, unknown>;
    if (typeof documentId !== "string" || !allowed.has(documentId)) continue;
    if (seen.has(documentId)) continue;
    if (confidence !== "likely" && confidence !== "possible") continue;
    seen.add(documentId);
    out.push({
      documentId,
      matchedText: typeof matchedText === "string" ? matchedText.slice(0, 120) : "",
      confidence,
    });
  }
  return out;
}
