import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(req: NextRequest) {
  const category = new URL(req.url).searchParams.get("category");
  const all = getDb().faq;
  const filtered = category ? all.filter((f) => f.category === category) : all;
  return NextResponse.json({ faq: filtered });
}
