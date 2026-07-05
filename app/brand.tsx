import Link from "next/link";

/**
 * Brand component for the site header.
 * Shows the full logo-long.svg layout.
 * 
 * Uses CSS variables for fills to adapt automatically to light and dark themes.
 */
export default function Brand() {
  return (
    <Link href="/" className="brand-link" id="site-logo">
      <svg
        viewBox="0 0 620 160"
        className="logo-long"
        style={{ height: "36px", width: "auto", display: "block" }}
        aria-label="Entity Briefing - Research Pilot"
      >
        {/* Icon */}
        <rect x="10" y="10" width="140" height="140" rx="28" fill="var(--ink)" />
        <rect x="48" y="55" width="64" height="11" rx="5.5" fill="var(--paper)" />
        <rect x="48" y="75" width="46" height="11" rx="5.5" fill="var(--paper)" />
        <rect x="48" y="95" width="29" height="11" rx="5.5" fill="var(--accent)" />

        {/* Wordmark */}
        <text
          x="182"
          y="78"
          fontFamily="var(--serif), Helvetica, Arial, sans-serif"
          fontSize="46"
          fontWeight="600"
          letterSpacing="0.2"
          fill="var(--ink)"
        >
          Entity Briefing
        </text>
        <text
          x="182"
          y="112"
          fontFamily="var(--mono), Helvetica, Arial, sans-serif"
          fontSize="20"
          fontWeight="400"
          letterSpacing="1.5"
          fill="var(--muted)"
        >
          RESEARCH PILOT
        </text>
      </svg>
    </Link>
  );
}
