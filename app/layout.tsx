import type { Metadata } from "next";
import "./globals.css";
import Nav from "./nav";

export const metadata: Metadata = {
  title: "Entity Research Briefing Pilot",
  description:
    "Submit a company, get a structured, source-tagged research briefing with a human review gate.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <div className="brand">
            <span className="brand-mark">EB</span>
            <span>
              Entity Briefing
              <span className="brand-sub" style={{ display: "block" }}>
                Research Pilot
              </span>
            </span>
          </div>
          <Nav />
        </header>
        <main className="container">{children}</main>
        <footer className="site-footer">
          SOURCE-TAGGED · HUMAN-REVIEWED · NEVER WRITES TO GOOGLE
        </footer>
      </body>
    </html>
  );
}
