export function MiniStepper({ labels, current }: { labels: string[]; current: number }) {
  return (
    <ol className="flex items-center gap-2" aria-label="Application progress">
      {labels.map((label, i) => {
        const stepNum = i + 1;
        const state = stepNum < current ? "done" : stepNum === current ? "current" : "upcoming";
        return (
          <li key={label} className="flex flex-1 items-center gap-2">
            <span
              aria-current={state === "current" ? "step" : undefined}
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                state === "upcoming"
                  ? "bg-[var(--color-secondary)] text-[var(--color-text-secondary)]"
                  : "bg-[var(--color-primary)] text-white"
              }`}
            >
              {stepNum}
            </span>
            <span
              className={`hidden text-sm font-medium sm:inline ${
                state === "upcoming" ? "text-[var(--color-text-secondary)]" : "text-[var(--color-text)]"
              }`}
            >
              {label}
            </span>
            {stepNum < labels.length && <span className="h-px flex-1 bg-[var(--color-border)]" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}
