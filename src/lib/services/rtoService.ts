import { getDb } from "@/lib/db";
import type { Rto } from "@/types";

// MockRTOService — searchable synthetic RTO directory (state → district → RTO).
export const MockRTOService = {
  listStates(): string[] {
    const db = getDb();
    return Array.from(new Set(db.rtos.map((r) => r.state))).sort();
  },

  listDistricts(state: string): string[] {
    const db = getDb();
    return Array.from(
      new Set(db.rtos.filter((r) => r.state === state).map((r) => r.district))
    ).sort();
  },

  listRtos(state: string, district: string): Rto[] {
    const db = getDb();
    return db.rtos.filter((r) => r.state === state && r.district === district);
  },

  search(query: string): Rto[] {
    const db = getDb();
    const q = query.trim().toLowerCase();
    if (!q) return db.rtos.slice(0, 8);
    return db.rtos
      .filter(
        (r) =>
          r.state.toLowerCase().includes(q) ||
          r.district.toLowerCase().includes(q) ||
          r.name.toLowerCase().includes(q) ||
          r.code.toLowerCase().includes(q)
      )
      .slice(0, 8);
  },

  getById(id: string): Rto | undefined {
    const db = getDb();
    return db.rtos.find((r) => r.id === id);
  },
};
