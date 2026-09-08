import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { askForJson, isAiConfigured } from "@/lib/ai/client";
import {
  INTAKE_SYSTEM,
  buildIntakePrompt,
  fieldsFilledByAi,
  mergeIntake,
  parseQuickCheck,
  sanitizeIntake,
} from "@/lib/ai/intake";

const bodySchema = z.object({ text: z.string().min(1).max(500) });

// Open to anonymous callers on purpose: the quick check is the pre-account
// exploration path (§2B says informational pages stay open). It writes
// nothing — it only turns a sentence into values the citizen then edits.
export async function POST(req: NextRequest) {
  const json = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Write a sentence about what you want to drive." }, { status: 400 });
  }

  const knownStates = Array.from(new Set(getDb().rtos.map((r) => r.state))).sort();
  // Deterministic first, always.
  const deterministic = parseQuickCheck(parsed.data.text, knownStates);

  const complete = deterministic.vehicleType && deterministic.age && deterministic.state;
  if (complete || !isAiConfigured()) {
    return NextResponse.json({ result: deterministic, assisted: { vehicleType: false, age: false, state: false } });
  }

  const raw = await askForJson({
    system: INTAKE_SYSTEM,
    user: buildIntakePrompt({ text: parsed.data.text, knownStates }),
    maxTokens: 200,
  });
  const merged = mergeIntake(deterministic, sanitizeIntake(raw, knownStates));
  return NextResponse.json({ result: merged, assisted: fieldsFilledByAi(deterministic, merged) });
}
