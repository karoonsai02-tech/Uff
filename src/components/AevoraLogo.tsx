interface AevoraLogoProps {
  className?: string;
  accentColor?: string;
}

/**
 * Custom geometric AEVORA architectural apex "A" mark.
 */
export function AevoraLogo({ className = 'w-7 h-7', accentColor = '#C6A769' }: AevoraLogoProps) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      className={className}
      role="img"
      aria-label="AEVORA mark"
    >
      <path
        d="M6 31L18 5L30 31"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      <line
        x1="11.5"
        y1="22.5"
        x2="24.5"
        y2="22.5"
        stroke={accentColor}
        strokeWidth="2.2"
        strokeLinecap="square"
      />
    </svg>
  );
}
