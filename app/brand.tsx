import Link from "next/link";
import Image from "next/image";

/**
 * Brand component for the site header.
 * Renders the logo-long.png asset — icon + wordmark in one image.
 */
export default function Brand() {
  return (
    <Link href="/" className="brand-link" id="site-logo">
      <Image
        src="/logo-long.png"
        alt="Entity Briefing – Research Pilot"
        width={204}
        height={100}
        priority
        style={{ height: "60px", width: "224px", display: "block" }}
      />
    </Link>
  );
}
