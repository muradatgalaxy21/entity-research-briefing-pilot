import type { Metadata } from "next";
import "./globals.css";
import Nav from "./nav";
import Brand from "./brand";

export const metadata: Metadata = {
  title: "Entity Research Briefing Pilot",
  description:
    "Submit a company, get a structured, source-tagged research briefing with a human review gate.",
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/favicon-16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    shortcut: "/favicon.ico",
    apple: [
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>
        <header className="site-header">
          <Brand />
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
