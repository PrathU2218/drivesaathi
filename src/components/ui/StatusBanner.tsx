import { AlertTriangle, CheckCircle2 } from "lucide-react";
import React from "react";

type Kind = "success" | "error" | "warning";

const STYLES: Record<Kind, { bg: string; fg: string; icon: React.ElementType }> = {
  success: { bg: "var(--color-success-bg)", fg: "var(--color-success)", icon: CheckCircle2 },
  error: { bg: "var(--color-error-bg)", fg: "var(--color-error)", icon: AlertTriangle },
  warning: { bg: "var(--color-warning-bg)", fg: "var(--color-warning)", icon: AlertTriangle },
};

export function StatusBanner({ kind, children }: { kind: Kind; children: React.ReactNode }) {
  const { bg, fg, icon: Icon } = STYLES[kind];
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className="flex items-start gap-3 rounded-xl p-4"
      style={{ background: bg, color: fg }}
    >
      <Icon size={20} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="text-sm font-medium">{children}</div>
    </div>
  );
}
