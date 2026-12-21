/** The EvalProof mark: a check inside a chain link, for "checked, and on the record". */
export function Logo({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ep-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c2622b" />
          <stop offset="1" stopColor="#a24c1d" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="28" height="28" rx="8" fill="url(#ep-g)" />
      <path
        d="M10 16.5l4 4 8-9"
        fill="none"
        stroke="#fffcf6"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
