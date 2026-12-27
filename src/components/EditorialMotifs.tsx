"use client";

/**
 * Small, purposeful geometric/editorial SVG motifs for NiyamVani.
 * Zero AI sparkles, zero generic stock illustrations, crisp at any DPR.
 */

export function SpiceJarMotif({ className = "h-12 w-12" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="32" cy="34" r="26" fill="#FDF3DD" />
      <rect x="23" y="14" width="18" height="6" rx="2" fill="#C87958" />
      <path
        d="M21 22h22l3 8v16a5 5 0 0 1-5 5H23a5 5 0 0 1-5-5V30l3-8Z"
        fill="#FFFFFF"
        stroke="#214B3B"
        strokeWidth="2"
      />
      <rect x="23" y="33" width="18" height="10" rx="1.5" fill="#DCE5D9" />
      <path d="M27 38h10" stroke="#214B3B" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="48" cy="18" r="4" fill="#E8B95F" />
    </svg>
  );
}

export function DocumentSpecimen({
  kind = "id",
  className = "h-14 w-12",
}: {
  kind?: "id" | "noc" | "lab" | "plan" | "photo" | "default";
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 48 56"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="3"
        y="3"
        width="42"
        height="50"
        rx="4"
        fill="#FFFFFF"
        stroke="#CFC9BA"
        strokeWidth="1.5"
      />
      {kind === "photo" ? (
        <>
          <rect x="11" y="11" width="26" height="30" rx="2" fill="#DCE5D9" />
          <circle cx="24" cy="22" r="5.5" fill="#214B3B" fillOpacity="0.8" />
          <path d="M14 39c1.8-6 5.5-8.5 10-8.5s8.2 2.5 10 8.5" fill="#214B3B" fillOpacity="0.7" />
        </>
      ) : kind === "id" ? (
        <>
          <rect x="9" y="12" width="11" height="13" rx="1.5" fill="#E8B95F" fillOpacity="0.65" />
          <rect x="24" y="13" width="15" height="3" rx="1" fill="#214B3B" fillOpacity="0.75" />
          <rect x="24" y="19" width="12" height="2.5" rx="1" fill="#AABBA8" />
          <rect x="9" y="31" width="30" height="2.5" rx="1" fill="#E4DFD3" />
          <rect x="9" y="37" width="24" height="2.5" rx="1" fill="#E4DFD3" />
          <rect x="9" y="43" width="16" height="2.5" rx="1" fill="#DCE5D9" />
        </>
      ) : kind === "lab" ? (
        <>
          <path
            d="M21 12v9l-6 12a3 3 0 0 0 2.7 4.3h12.6A3 3 0 0 0 33 33l-6-12v-9"
            stroke="#214B3B"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M18 30h12l2.5 5H15.5L18 30Z" fill="#DCE5D9" />
          <path d="M19 12h10" stroke="#C87958" strokeWidth="1.8" strokeLinecap="round" />
          <rect x="11" y="43" width="26" height="2.5" rx="1" fill="#E4DFD3" />
        </>
      ) : kind === "noc" ? (
        <>
          <rect x="10" y="11" width="28" height="3" rx="1" fill="#214B3B" fillOpacity="0.75" />
          <rect x="10" y="18" width="28" height="2.2" rx="1" fill="#E4DFD3" />
          <rect x="10" y="23" width="24" height="2.2" rx="1" fill="#E4DFD3" />
          <rect x="10" y="28" width="26" height="2.2" rx="1" fill="#E4DFD3" />
          <circle cx="31" cy="40" r="6" fill="#FDF3DD" stroke="#E8B95F" strokeWidth="1.5" />
          <path d="M10 41h13" stroke="#29352E" strokeWidth="1.5" strokeLinecap="round" />
        </>
      ) : kind === "plan" ? (
        <>
          <rect x="10" y="11" width="28" height="24" fill="#F6F3EB" stroke="#214B3B" strokeWidth="1.3" />
          <path d="M10 22h16M26 11v24M20 22v13" stroke="#214B3B" strokeWidth="1.2" />
          <rect x="12" y="13" width="12" height="7" fill="#DCE5D9" />
          <rect x="28" y="13" width="8" height="10" fill="#FDF3DD" />
          <rect x="10" y="40" width="20" height="2.5" rx="1" fill="#E4DFD3" />
        </>
      ) : (
        <>
          <rect x="10" y="12" width="22" height="3" rx="1" fill="#214B3B" fillOpacity="0.75" />
          <rect x="10" y="20" width="28" height="2.5" rx="1" fill="#E4DFD3" />
          <rect x="10" y="26" width="25" height="2.5" rx="1" fill="#E4DFD3" />
          <rect x="10" y="32" width="27" height="2.5" rx="1" fill="#E4DFD3" />
          <rect x="10" y="39" width="14" height="5" rx="1.5" fill="#DCE5D9" />
        </>
      )}
    </svg>
  );
}

export function AllClearMotif({ className = "h-14 w-14" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
      <circle cx="32" cy="32" r="24" fill="#DCE5D9" />
      <circle cx="32" cy="32" r="16" fill="#FFFFFF" stroke="#214B3B" strokeWidth="2" />
      <path
        d="M25 32.5l5 5 10-11"
        stroke="#214B3B"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="50" cy="16" r="4" fill="#E8B95F" />
    </svg>
  );
}
