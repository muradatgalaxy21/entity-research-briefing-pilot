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
       Form Intake (Next.js) ──(POST /api/submit)──► n8n Webhook Node (Intake)
                                                            │
                                                            ▼
                                                    Tavily search ──► Tavily news
                                                            │
                                                            ▼
                                                    GPT-4o-mini Structuring
                                                            │
                                                            ▼
                                                    Confidence verification (Code node)
                                                            │
                                                            ▼
                                                    Google Sheets · Pending Review
                                                            │
                                                            ├──(GET /api/sheet, polls 15s when active)──► Next.js Results View (read-only)
                                                            │                                                     ▲
                                                            ▼ (Approval Sync workflow)                            │
                                                    Google Sheets · Approved Briefings ───────────────────────────┘
```

Plus an **Error Handler** workflow that catches failures and logs them to an `Error Log` sheet.

---

## Frontend

- **Submit tab**: Replaces n8n's native form UI to provide a public-facing intake without exposing the n8n webhook URL directly.
- **Results tab**: A read-only status view for stakeholders who shouldn't get Google Sheet access. This is explicitly not the review tool — approval still happens in Sheets.
- **Visibility-aware polling**: Uses the Page Visibility API (`visibilitychange`) to pause background polling completely, instantly resuming and refreshing data on focus to save API quota.
- **Tolerant parsing**: Since Google Sheet columns are not schema-enforced, the frontend uses tolerant parsing to prevent failures from layout/column variations.

---

## How it works

### 1. Intake

A Next.js frontend form captures the company name (required) and website/LinkedIn URL (optional) and POSTs them to the application's `/api/submit` route. This endpoint acts as a secure proxy, validating the input and forwarding it along with a shared webhook secret to the n8n **Webhook** node to initiate the research pipeline. This server-side handoff ensures the webhook URL and API credentials are kept private.

### 2. Research

Two **HTTP Request** nodes call the **Tavily Search API** — one for company overview/industry, one for recent news. Each returns real results with source URLs.

### 3. Structuring (the core)

A **GPT-4o-mini (OpenAI)** node receives the raw search results and structures them into a fixed JSON schema. The prompt forces explicit confidence labelling:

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
| Orchestration | n8n (Self-hosted or Cloud) |
| Search / research | Tavily Search API |
| LLM structuring | GPT-4o-mini (OpenAI API) |
| Storage / review / "CRM" | Google Sheets |
| Frontend Dashboard | Next.js (React / TypeScript) |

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
- **API Quota Management & Visibility-Aware Polling:** Polling the Google Sheets API client-side is a potential quota bottleneck (default Google Sheets API limit is 100 requests per 100 seconds per user). To prevent rate-limiting when multiple dashboard tabs are open, the client uses the Page Visibility API (`visibilitychange`). Polling is set to 15 seconds and is suspended entirely when the tab is backgrounded or hidden, with an immediate refresh triggered the moment the tab is refocused.
- **Model Correction from Placeholder:** The workflow JSON configuration and documentation originally referenced `GPT-4.1-mini` (a placeholder model identifier). This has been corrected to OpenAI's actual production-ready `GPT-4o-mini` model to ensure n8n OpenAI integration runs successfully.

---

## Demo

Here is a visual walkthrough demonstrating the Next.js form submission and the results dashboard integration:

### Walkthrough Recording
![App Walkthrough](file:///C:/Users/H0P/.gemini/antigravity-ide/brain/ad592c65-78f8-4887-831d-c1fb82800912/walkthrough_demo_1783271667741.webp)

### Interface Walkthrough
````carousel
![Intake Page](file:///C:/Users/H0P/.gemini/antigravity-ide/brain/ad592c65-78f8-4887-831d-c1fb82800912/intake_page_1783271685784.png)
<!-- slide -->
![Form Filled](file:///C:/Users/H0P/.gemini/antigravity-ide/brain/ad592c65-78f8-4887-831d-c1fb82800912/form_filled_1783271700901.png)
<!-- slide -->
![Submission State](file:///C:/Users/H0P/.gemini/antigravity-ide/brain/ad592c65-78f8-4887-831d-c1fb82800912/submission_state_1783271716583.png)
<!-- slide -->
![Pending Reviews Tab](file:///C:/Users/H0P/.gemini/antigravity-ide/brain/ad592c65-78f8-4887-831d-c1fb82800912/pending_tab_loaded_1783271744310.png)
<!-- slide -->
![Approved Briefings Tab](file:///C:/Users/H0P/.gemini/antigravity-ide/brain/ad592c65-78f8-4887-831d-c1fb82800912/approved_tab_loaded_1783271757509.png)
````

---

## Getting Started

Setting up the pilot requires importing the n8n workflows, preparing the Google Sheet, and running the Next.js frontend.

### Prerequisites

- An n8n instance (Self-hosted or Cloud)
- Google Cloud Console access (to set up a Google Sheets service account)
- Node.js (v18 or higher recommended)
- Tavily Search API key
- OpenAI API key

### 1. Set Up the Back-End (n8n Workflows)

1. **Import Workflows**:
   - Create a new n8n workflow and import [Intake - Webhook.json](./workflows/Intake%20-%20Webhook.json).
   - Create a second n8n workflow and import [Approval Sync - Entity Briefing Pilot.json](./workflows/Approval%20Sync%20-%20Entity%20Briefing%20Pilot.json).
   - Create a third n8n workflow and import [Error Handler - Entity Briefing Pilot.json](./workflows/Error%20Handler%20-%20Entity%20Briefing%20Pilot.json).

2. **Configure Credentials**:
   - Set up your API key credentials for Tavily Search and OpenAI in your n8n instance.
   - Configure Google Sheets credentials for n8n to connect to your spreadsheet.

3. **Set Up Google Sheets**:
   - Create a Google Sheet with three tabs: `Pending Review`, `Approved Briefings`, and `Error Log`.
   - Update the spreadsheet IDs and tab names in the n8n nodes to match your sheet.

### 2. Run the Next.js Frontend Locally

Clone the repository and run:
```bash
npm install
# Set N8N_WEBHOOK_URL and Google Sheets API credentials in .env.local (see .env.example)
npm run dev
```
