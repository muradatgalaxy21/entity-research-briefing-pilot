# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A pilot that turns a company name into a structured, source-tagged research briefing with a human review gate. Two halves:

1. **n8n workflows** (`workflows/*.json`) — the actual research pipeline. Not code in this repo; exported workflow JSON imported into a self-hosted n8n instance.
2. **Next.js app** (`app/`, `lib/`) — a thin branded front-end: a Submit tab that POSTs to the n8n webhook, and a read-only Results tab that renders the Google Sheet.

The app **never writes data**. All writes (research output, approval sync) happen inside n8n. The app only forwards a submit request and reads the sheet.

## Commands

```bash
npm install
npm run dev      # http://localhost:3000
npm run build
npm run start    # serve production build
npm run lint     # next lint
```

No test suite exists. Verification is manual end-to-end — see `APP_SETUP.md` "Verify".

Env: copy `.env.example` → `.env.local` and fill all values. The app fails at request time (500) if `GOOGLE_*` or `N8N_WEBHOOK_URL` vars are missing.

## Architecture — the data flow

```
Submit tab  → POST /api/submit → n8n Webhook → [research + LLM + verify] → Google Sheet (Pending Review)
                                                         (reviewer flips row to Approved in the sheet)
                                                         (n8n Approval Sync copies → Approved Briefings)
Results tab → GET /api/sheet?tab=... → Google Sheets API (read-only) → render
```

- `app/api/submit/route.ts` — server-to-server POST to n8n. Webhook URL + `N8N_WEBHOOK_SECRET` stay server-side, never reach the browser. The secret is echoed to n8n where an IF node rejects mismatches.
- `app/api/sheet/route.ts` — `force-dynamic` GET, reads a tab via `lib/sheets.ts`. `?tab=approved` else defaults to pending.
- `lib/sheets.ts` — single Google entry point. Read-only **by construction**: requests only `spreadsheets.readonly`, service account is shared as Viewer. `readTab()` maps each row header→value. Don't add a write path here — writes belong in n8n.
- `app/results/page.tsx` — client component, auto-refreshes every 5s. Holds the **tolerant field extraction** logic (`pick`, `parseList`): n8n may store the nested briefing schema as dotted keys (`overview.text`), spaced keys, or arrays as JSON strings, so field lookup tries several spellings before giving up. Keep this tolerance when editing — the sheet column shape is not guaranteed.

## Key invariants (don't break these)

- **App is read-only on Google.** The only scope is `spreadsheets.readonly`. Any write feature must go through n8n, not this app.
- **Confidence labels are verified in code, not trusted from the LLM.** In the n8n pipeline a `verified` field with no `source_url` is programmatically downgraded to `inferred`.
- **Approval sync dedups via a `Synced` flag.** The scheduled n8n workflow marks copied rows so reruns don't duplicate.
- `GOOGLE_PRIVATE_KEY` arrives with literal `\n`; `lib/sheets.ts` un-escapes them — keep that when touching auth.

## n8n side

The pipeline lives in `workflows/`. There are two intake variants: `Intake - Entity Briefing Pilot.json` (Form Trigger, n8n Cloud) and `Intake - Webhook.json` (Webhook node, used by the Next.js app on self-hosted Render). The app talks to the Webhook variant. Setup, migration, and webhook conversion steps: `APP_SETUP.md`. Pipeline design: `README.md`.

## Deployment

`render.yaml` is a Render blueprint declaring Postgres + the n8n Docker service. The Next.js app deploys as a separate Render Node service (`npm install && npm run build` / `npm run start`). Details in `APP_SETUP.md`.

## Doc inconsistency to be aware of

`README.md` is inconsistent about the LLM: its ASCII diagram says "GPT-4.1-mini (OpenAI)" while the prose and tools table say "Claude (Anthropic)". The structuring/confidence design is identical either way; confirm which model the actual workflow node uses before relying on either statement.
