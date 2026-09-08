import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { MockDocumentService } from "@/lib/services/documentService";
import { getOrCreateSessionId } from "@/lib/session";

export async function GET() {
  const sessionId = await getOrCreateSessionId();
  return NextResponse.json({ documents: MockDocumentService.checklistFor(sessionId) });
}

const bodySchema = z.object({ documentId: z.string().min(1) });

export async function POST(req: NextRequest) {
  const sessionId = await getOrCreateSessionId();
  const json = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid document id." }, { status: 400 });
  }
  const documents = MockDocumentService.markReady(sessionId, parsed.data.documentId);
  return NextResponse.json({ documents });
}
