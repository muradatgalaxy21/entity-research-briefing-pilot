# Entity Research Briefing Pilot

An automated workflow that turns a company name into a structured, source-tagged research briefing — with a human review gate before anything is approved for handoff.

Built in n8n. Research → structured LLM output → confidence & source tagging → human review → approved handoff.

---

## Problem

Manual entity research is slow, inconsistent, and hard to trust. An analyst Googles a company, copies scattered facts into a doc, and the output has no standard shape, no source links, and no signal for what's verified versus guessed. At any scale this breaks down: you can't audit it, you can't hand it off cleanly, and you can't tell a confident fact from a hallucinated one.

This pilot automates the research and structuring while keeping a human in the loop for approval — so speed doesn't cost trust.

---

## Architecture

```
Form intake
   │
   ▼
Tavily search ──► Tavily news        (API-based research, web lookups)
   │
   ▼
GPT-4.1-mini (OpenAI)                   (structure raw results into fixed JSON schema)
   │
   ▼
Confidence verification (Code node)  (programmatic check — don't trust the LLM's own label)
   │
   ▼
Google Sheets · Pending Review       (human reads, edits, sets Approved / Rejected)
   │
   ▼  (separate scheduled workflow)
Approval Sync ──► Approved Briefings  (copy approved rows, mark source Synced to prevent dupes)
```

Plus an **Error Handler** workflow that catches failures and logs them to an `Error Log` sheet.

---

## How it works

### 1. Intake
An n8n **Form Trigger** captures two fields: company name (required) and website/LinkedIn URL (optional). No custom frontend code.

### 2. Research
Two **HTTP Request** nodes call the **Tavily Search API** — one for company overview/industry, one for recent news. Each returns real results with source URLs.

### 3. Structuring (the core)
A **Claude (Anthropic)** node receives the raw search results and structures them into a fixed JSON schema. The prompt forces explicit confidence labelling:
- `verified` — only if the search results directly state it *with* a source URL.
- `inferred` — if the model is reasoning/estimating rather than reading it directly.
- Never blank — writes `insufficient data` when nothing is found.

```json
{
  "company_name": "",
  "overview":     { "text": "", "confidence": "verified | inferred", "source_url": "" },
  "industry":     { "text": "", "confidence": "", "source_url": "" },
  "key_people":   [{ "name": "", "role": "", "confidence": "", "source_url": "" }],
  "recent_news":  [{ "headline": "", "summary": "", "confidence": "", "source_url": "" }],
  "review_status": "Pending"
}
```

### 4. Confidence verification
A **Code node** independently checks every field: if `confidence = "verified"` but there's no `source_url`, it programmatically downgrades the field to `inferred`. The LLM's self-labelling is not blindly trusted — verification is enforced in code.

### 5. Human review
The structured briefing is appended to a Google Sheet (`Pending Review`) with `review_status = Pending`. A reviewer reads the row and sets it to **Approved** or **Rejected**. Google Sheets *is* the review interface — no custom approval UI needed for v1.

### 6. Approved handoff
A **separate scheduled workflow** (`Approval Sync`, runs every 10 min) reads `Pending Review`, filters to `review_status = Approved`, copies those rows into `Approved Briefings`, then marks the source row `Synced`. The Synced flag is a dedup guard — without it, the same approved rows would copy on every run.

### 7. Error handling
- **Retry on fail** (3 tries) on the Tavily HTTP nodes — transient API/rate-limit blips auto-recover.
- A dedicated **Error Handler** workflow (triggered via n8n's Error Trigger) logs any failure — timestamp, workflow, error message, failing node — to an `Error Log` sheet.

---

## Tools

| Layer | Tool |
|---|---|
| Orchestration | n8n (Cloud) |
| Search / research | Tavily Search API |
| LLM structuring | Claude (Anthropic API) |
| Storage / review / "CRM" | Google Sheets |

---

## v1 scope vs. a production build

This is a deliberately scoped pilot. Same architecture the full job spec wanted, sized to ship in days.

**In v1:**
- One entity type — companies only
- One data source — Tavily (search + news)
- Spreadsheet-based review instead of a custom approval UI
- Google Sheets as the "CRM"
- n8n's built-in retry + an error-log workflow

**A production build would add:**
- Real CRM integration for the handoff (HubSpot / Salesforce)
- Multi-entity support — people and products, not just companies
- Multiple/defined data sources with cross-source corroboration
- A custom approval UI with inline field editing
- Full audit logging and structured retries

The scope cut is a judgment call, not a limitation to hide: ship the working architecture first, expand the surface area second.

---

## Engineering details worth noting

- **The LLM's confidence label is not trusted on its own.** A `verified` claim with no source URL is programmatically demoted to `inferred`. Self-reported confidence is treated as a claim to check, not a fact.
- **Dedup is explicit.** The scheduled sync marks synced rows so a recurring job never duplicates approved briefings.
- **Error handling was tested via the production path, not just the happy path** — n8n only fires the Error Workflow on production executions, so the failure path was validated against a real production-URL submission with a deliberately broken API key.

---

## Demo

- Screenshots: both workflow canvases (intake + approval sync).
- 60–90s walkthrough: submit form → row appears in Pending Review → approve → row lands in Approved Briefings.

---

## Getting Started

To run the Next.js frontend application locally, follow these steps:

### Prerequisites
- Node.js (v18 or higher recommended)
- npm or yarn

### Installation & Run

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Configure Environment Variables**:
   Copy `.env.example` to `.env.local` and fill in the required Google Sheets API and n8n webhook settings:
   ```bash
   cp .env.example .env.local
   ```
   For full instructions on obtaining Google Service Account keys and setting up n8n, refer to the [App + Hosting Setup Guide](file:///e:/Murad-Ahmad-Lets-Do-it/entity-research-briefing-pilot/APP_SETUP.md).

3. **Start the Development Server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser to view the application.
