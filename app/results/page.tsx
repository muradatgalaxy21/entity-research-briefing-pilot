"use client";

import { useCallback, useEffect, useState } from "react";

type Row = Record<string, string>;
type TabKey = "pending" | "approved";

const REFRESH_MS = 15000;

export default function ResultsPage() {
  const [tab, setTab] = useState<TabKey>("pending");
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    async (which: TabKey, silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await fetch(`/api/sheet?tab=${which}`, { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || data.error || "Failed to load");
        setRows(data.rows ?? []);
        setError("");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Reload on tab change.
  useEffect(() => {
    load(tab);
  }, [tab, load]);

  // Auto-refresh the active tab so fresh rows surface live, pausing when unfocused/hidden.
  useEffect(() => {
    let id: NodeJS.Timeout;

    function startPolling() {
      id = setInterval(() => {
        if (document.visibilityState === "visible") {
          load(tab, true);
        }
      }, REFRESH_MS);
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        // Fetch immediately on focus, then resume interval
        load(tab, true);
        startPolling();
      } else {
        clearInterval(id);
      }
    }

    if (document.visibilityState === "visible") {
      startPolling();
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [tab, load]);

  return (
    <>
      <div className="page-head">
        <p className="eyebrow">Briefing Queue</p>
        <h1>{tab === "pending" ? "Pending Review" : "Approved Briefings"}</h1>
        <p className="subtitle">
          Live, read-only view of the Google Sheet. This app never writes —
          approvals happen in the sheet, sync happens in n8n.
        </p>
      </div>

      <div className="toolbar">
        <div className="toggle">
          <button
            className={tab === "pending" ? "active" : ""}
            onClick={() => setTab("pending")}
          >
            Pending Review
          </button>
          <button
            className={tab === "approved" ? "active" : ""}
            onClick={() => setTab("approved")}
          >
            Approved Briefings
          </button>
        </div>
        <button className="btn-ghost" onClick={() => load(tab)}>
          ↻ Refresh
        </button>
        <span className="spacer" />
        <span className="note">
          <span className="live-dot" /> Live · {REFRESH_MS / 1000}s
        </span>
      </div>

      {error && (
        <div className="banner err">
          <span className="banner-icon">!</span>
          <div>{error}</div>
        </div>
      )}

      {tab === "approved" && <ApprovalNotice />}

      {loading && rows.length === 0 ? (
        <>
          <SkeletonCard />
          <SkeletonCard />
        </>
      ) : rows.length === 0 ? (
        <div className="empty">
          <div className="empty-title">Nothing here yet</div>
          <div className="empty-sub">
            {tab === "pending"
              ? "Submit a company to populate the review queue."
              : "Approved briefings appear once a reviewer signs off."}
          </div>
        </div>
      ) : (
        rows.map((row, i) => <Briefing key={i} row={row} />)
      )}
    </>
  );
}

function SkeletonCard() {
  return (
    <div className="skeleton">
      <div className="sk-line" style={{ width: "40%", height: 18 }} />
      <div className="sk-line" style={{ width: "90%" }} />
      <div className="sk-line" style={{ width: "75%" }} />
      <div className="sk-line" style={{ width: "55%", marginBottom: 0 }} />
    </div>
  );
}

// Approved briefings are human-in-the-loop: a row only lands here after a
// reviewer flips it to "Approved" in the sheet and n8n's Approval Sync copies
// it over. The mail button pings the admin to action a pending review.
const ADMIN_EMAIL = "muradandahad.duo@gmail.com";

function ApprovalNotice() {
  const subject = encodeURIComponent("Approval requested: Entity Briefing");
  const body = encodeURIComponent(
    "Hi,\n\nA briefing is in Pending Review and needs human approval to appear " +
      "in Approved Briefings. Please review the sheet and flip the row's " +
      "review_status to Approved.\n\nThanks."
  );
  return (
    <div className="banner info">
      <span className="banner-icon">⚑</span>
      <div style={{ flex: 1, minWidth: 220 }}>
        <strong>Human-in-the-loop:</strong> briefings appear here only after an
        admin reviews the entry and sets <code>review_status</code> to{" "}
        <strong>Approved</strong> in the sheet — n8n then syncs it across.
      </div>
      <a className="btn-mail" href={`mailto:${ADMIN_EMAIL}?subject=${subject}&body=${body}`}>
        Request admin approval
      </a>
    </div>
  );
}

// ── Tolerant field extraction ────────────────────────────────────
// n8n may flatten the nested schema as dotted keys ("overview.text"),
// spaced keys ("overview text"), or store arrays as JSON strings. Try
// several spellings before giving up.
function pick(row: Row, ...keys: string[]): string {
  const norm = (s: string) => s.toLowerCase().replace(/[_\s]/g, ".");
  for (const k of keys) {
    const nk = norm(k);
    const hit = Object.keys(row).find((rk) => norm(rk) === nk);
    if (hit && row[hit]) return row[hit];
  }
  return "";
}

function ConfidenceBadge({ value }: { value: string }) {
  const v = value.toLowerCase();
  if (!v) return null;
  const verified = v.includes("verif");
  const cls = verified ? "verified" : "inferred";
  return (
    <span className={`badge ${cls}`}>
      {verified ? "✓" : "~"} {value}
    </span>
  );
}

function Field({
  label,
  row,
  base,
}: {
  label: string;
  row: Row;
  base: string;
}) {
  const text = pick(row, base, `${base}.text`);
  const confidence = pick(row, `${base}.confidence`);
  const source = pick(row, `${base}.source_url`, `${base}.source`);
  if (!text) return null;
  return (
    <div className="field">
      <div className="field-label">
        {label} {confidence && <ConfidenceBadge value={confidence} />}
      </div>
      <div className="field-value">{text}</div>
      {source && (
        <div className="src" style={{ marginTop: 6 }}>
          <a href={source} target="_blank" rel="noreferrer">
            {source}
          </a>
        </div>
      )}
    </div>
  );
}

function parseList(row: Row, base: string): unknown[] {
  const raw = pick(row, base, `${base}.json`);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function Briefing({ row }: { row: Row }) {
  const name =
    pick(row, "company_name", "companyName", "company", "name") || "Untitled";
  const status = pick(row, "review_status", "status");
  const people = parseList(row, "key_people");
  const news = parseList(row, "recent_news");

  const statusCls = status.toLowerCase().includes("approv")
    ? "approved"
    : status.toLowerCase().includes("pend")
    ? "pending"
    : "";

  return (
    <div className="briefing">
      <div className="briefing-head">
        <div>
          <h3 className="briefing-title">{name}</h3>
          <div className="briefing-meta">ENTITY DOSSIER</div>
        </div>
        {status && <span className={`badge status ${statusCls}`}>{status}</span>}
      </div>

      <Field label="Overview" row={row} base="overview" />
      <Field label="Industry" row={row} base="industry" />

      {people.length > 0 && (
        <div className="field">
          <div className="field-label">Key people</div>
          <ul className="people">
            {people.map((p, i) => {
              const person = p as Record<string, string>;
              return (
                <li key={i}>
                  <strong>{person.name}</strong>
                  {person.role ? ` — ${person.role}` : ""}
                  <div className="item-meta">
                    {person.confidence && (
                      <ConfidenceBadge value={person.confidence} />
                    )}
                    {person.source_url && (
                      <span className="src">
                        <a href={person.source_url} target="_blank" rel="noreferrer">
                          source ↗
                        </a>
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {news.length > 0 && (
        <div className="field">
          <div className="field-label">Recent news</div>
          <ul className="news">
            {news.map((n, i) => {
              const item = n as Record<string, string>;
              return (
                <li key={i}>
                  <strong>{item.headline}</strong>
                  {item.summary ? ` — ${item.summary}` : ""}
                  <div className="item-meta">
                    {item.confidence && (
                      <ConfidenceBadge value={item.confidence} />
                    )}
                    {item.source_url && (
                      <span className="src">
                        <a href={item.source_url} target="_blank" rel="noreferrer">
                          source ↗
                        </a>
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
