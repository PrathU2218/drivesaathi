// Original editorial-vector illustration: a road with five journey
// checkpoints, a phone (the guide), and a motorcycle silhouette reaching
// the destination. No external assets, no third-party branding.
export function HeroJourney() {
  return (
    <svg viewBox="0 0 480 380" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="">
      <rect x="0" y="0" width="480" height="380" rx="24" fill="var(--color-secondary)" />

      {/* road */}
      <path
        d="M40 300 C 120 300, 130 220, 210 210 S 320 130, 440 90"
        stroke="var(--color-primary)"
        strokeWidth="10"
        strokeLinecap="round"
        fill="none"
        opacity="0.15"
      />
      <path
        d="M40 300 C 120 300, 130 220, 210 210 S 320 130, 440 90"
        stroke="var(--color-primary)"
        strokeWidth="3"
        strokeDasharray="2 14"
        strokeLinecap="round"
        fill="none"
      />

      {/* checkpoints 1-4 */}
      <circle cx="40" cy="300" r="9" fill="var(--color-primary)" />
      <circle cx="167" cy="240" r="9" fill="var(--color-primary)" />
      <circle cx="260" cy="176" r="9" fill="var(--color-primary)" />
      <circle cx="360" cy="118" r="9" fill="var(--color-primary)" />

      {/* checkpoint 5 — destination */}
      <circle cx="440" cy="90" r="14" fill="var(--color-success)" />
      <path
        d="M433 90 l5 5 l9 -11"
        stroke="white"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />

      {/* phone card, the "guide" */}
      <g>
        <rect x="150" y="60" width="86" height="150" rx="16" fill="white" stroke="var(--color-border)" strokeWidth="2" />
        <rect x="164" y="80" width="58" height="8" rx="4" fill="var(--color-saffron)" />
        <rect x="164" y="98" width="58" height="6" rx="3" fill="var(--color-border)" />
        <rect x="164" y="110" width="40" height="6" rx="3" fill="var(--color-border)" />
        <rect x="164" y="132" width="58" height="34" rx="8" fill="var(--color-secondary)" />
        <path
          d="M176 149 l7 7 l14 -16"
          stroke="var(--color-success)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <rect x="164" y="178" width="58" height="10" rx="5" fill="var(--color-primary)" />
      </g>

      {/* motorcycle silhouette near the destination */}
      <g transform="translate(330,150)">
        <circle cx="12" cy="42" r="12" fill="none" stroke="var(--color-primary)" strokeWidth="3.5" />
        <circle cx="66" cy="42" r="12" fill="none" stroke="var(--color-primary)" strokeWidth="3.5" />
        <path
          d="M12 42 L34 22 H50 L66 42 M34 22 L28 8 H16"
          stroke="var(--color-primary)"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <circle cx="42" cy="14" r="7" fill="var(--color-saffron)" />
      </g>

      {/* applicant figure at the start */}
      <g transform="translate(20,240)">
        <circle cx="18" cy="10" r="9" fill="var(--color-primary)" />
        <path
          d="M18 20 C 6 22, 4 40, 4 52 H32 C 32 40, 30 22, 18 20 Z"
          fill="var(--color-primary)"
        />
      </g>
    </svg>
  );
}
