import React from "react";
import clsx from "clsx";

export function Card({
  className,
  children,
  as: Tag = "div",
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { as?: React.ElementType }) {
  return (
    <Tag
      className={clsx(
        "rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5",
        className
      )}
      {...props}
    >
      {children}
    </Tag>
  );
}

export function SelectableCard({
  selected,
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={clsx(
        "touch-target w-full rounded-xl border-2 p-5 text-left transition-colors duration-150",
        selected
          ? "border-[var(--color-primary)] bg-[var(--color-secondary)]"
          : "border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)]",
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
