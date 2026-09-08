// Minimal server-side AI client. No SDK dependency — a single fetch against
// the Messages API, so package.json is unchanged (§16).
//
// Three rules this file exists to enforce:
//   1. It is never the source of truth. Callers use it for suggestions over
//      open-ended text; every result is re-validated against deterministic
//      data before it reaches the citizen or the state machine.
//   2. It never throws. A missing key, a timeout, a rate limit or malformed
//      JSON all return null, and every caller has a working non-AI path.
//   3. It returns parsed JSON or nothing. Free prose is treated as failure.

const API_URL = "https://api.anthropic.com/v1/messages";
const MODEL = process.env.DS_AI_MODEL ?? "claude-haiku-4-5-20251001";
const TIMEOUT_MS = Number(process.env.DS_AI_TIMEOUT_MS ?? 8000);

export function isAiConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

// Models sometimes wrap JSON in a code fence despite instructions. Strip it
// rather than failing the request over formatting.
function extractJson(text: string): unknown | null {
  const cleaned = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start === -1 || end <= start) return null;
    try {
      return JSON.parse(cleaned.slice(start, end + 1));
    } catch {
      return null;
    }
  }
}

export async function askForJson(params: {
  system: string;
  user: string;
  maxTokens?: number;
}): Promise<unknown | null> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(API_URL, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: params.maxTokens ?? 600,
        system: params.system,
        messages: [{ role: "user", content: params.user }],
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const text = Array.isArray(data?.content)
      ? data.content
          .filter((block: { type?: string }) => block?.type === "text")
          .map((block: { text?: string }) => block.text ?? "")
          .join("")
      : "";
    if (!text) return null;
    return extractJson(text);
  } catch {
    // Network error, abort on timeout, malformed body — all the same to the
    // caller: no suggestion this time.
    return null;
  } finally {
    clearTimeout(timer);
  }
}
