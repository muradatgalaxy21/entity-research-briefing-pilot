"use client";

import { useState } from "react";
import Link from "next/link";

type Status = "idle" | "submitting" | "ok" | "error";

const STEPS = [
  { t: "Search", d: "Tavily sweeps the web for the entity and its footprint." },
  { t: "Structure", d: "GPT-4o-mini organizes findings into the briefing schema." },
  { t: "Verify", d: "Claims without a source URL are downgraded to inferred." },
  { t: "Review", d: "Lands in the queue for a human to approve in the sheet." },
];

export default function SubmitPage() {
  const [companyName, setCompanyName] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!companyName.trim()) return;
    setStatus("submitting");
    setError("");
    try {
      const res = await fetch("/api/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyName, websiteUrl }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
      setStatus("ok");
      setCompanyName("");
      setWebsiteUrl("");
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Something went wrong");
    }
  }

  return (
    <>
      <div className="page-head">
        <p className="eyebrow">New Briefing</p>
        <h1>Turn a company name into a sourced dossier.</h1>
        <p className="subtitle">
          Kick off the research pipeline — web search, GPT-4o-mini structuring, and
          confidence tagging — then track it through the human review gate.
        </p>
      </div>

      {status === "ok" && (
        <div className="banner ok">
          <span className="banner-icon">✓</span>
          <div>
            Submitted. The briefing is being researched and structured. It
            appears under <strong>Pending Review</strong> on the{" "}
            <Link href="/results">Results</Link> tab in a few seconds.
          </div>
        </div>
      )}
      {status === "error" && (
        <div className="banner err">
          <span className="banner-icon">!</span>
          <div>{error}</div>
        </div>
      )}

      <div className="submit-grid">
        <form className="card" onSubmit={onSubmit}>
          <div className="form-field">
            <label htmlFor="companyName">Company name</label>
            <input
              id="companyName"
              type="text"
              placeholder="e.g. Anthropic"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="websiteUrl">
              Website or LinkedIn URL{" "}
              <span className="label-hint">— optional, sharpens results</span>
            </label>
            <input
              id="websiteUrl"
              type="text"
              placeholder="https://…"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
            />
          </div>

          <button
            type="submit"
            className="btn-block"
            disabled={status === "submitting" || !companyName.trim()}
          >
            {status === "submitting" ? (
              <>
                <span className="spinner" /> Researching…
              </>
            ) : (
              "Generate briefing"
            )}
          </button>
        </form>

        <aside className="pipeline">
          <h2>What happens next</h2>
          {STEPS.map((s, i) => (
            <div className="step" key={i}>
              <span className="step-num">{i + 1}</span>
              <div className="step-body">
                <strong>{s.t}</strong>
                <span>{s.d}</span>
              </div>
            </div>
          ))}
        </aside>
      </div>
    </>
  );
}
