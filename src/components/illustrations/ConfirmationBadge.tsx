export function ConfirmationBadge() {
  return (
    <svg viewBox="0 0 220 160" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="">
      <path
        d="M10 130 C 60 130, 70 90, 110 85 S 170 60, 210 40"
        stroke="var(--color-border)"
        strokeWidth="6"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M10 130 C 60 130, 70 90, 110 85 S 170 60, 210 40"
        stroke="var(--color-saffron)"
        strokeWidth="2"
        strokeDasharray="2 12"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="10" cy="130" r="6" fill="var(--color-primary)" />
      <circle cx="210" cy="40" r="22" fill="var(--color-success)" />
      <path
        d="M198 40 l8 8 l16 -18"
        stroke="white"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
