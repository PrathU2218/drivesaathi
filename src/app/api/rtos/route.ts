import { NextRequest, NextResponse } from "next/server";
import { MockRTOService } from "@/lib/services/rtoService";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const state = searchParams.get("state");
  const district = searchParams.get("district");
  const q = searchParams.get("q");
  const id = searchParams.get("id");
  const mode = searchParams.get("mode"); // "states" | "districts" | "rtos" | "search" | "byId"

  if (mode === "byId" && id) {
    const rto = MockRTOService.getById(id);
    return NextResponse.json({ rto: rto ?? null });
  }
  if (mode === "states") {
    return NextResponse.json({ states: MockRTOService.listStates() });
  }
  if (mode === "districts" && state) {
    return NextResponse.json({ districts: MockRTOService.listDistricts(state) });
  }
  if (mode === "rtos" && state && district) {
    return NextResponse.json({ rtos: MockRTOService.listRtos(state, district) });
  }
  return NextResponse.json({ rtos: MockRTOService.search(q ?? "") });
}
