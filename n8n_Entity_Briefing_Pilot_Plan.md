# n8n Project: Entity Research Briefing Pilot
**Your first n8n build — scoped down from the Upwork job spec into something finishable.**

---

## What we're cutting from the original job spec, and why

The real Upwork post wanted: multi-source lookups, CRM handoff, full audit logging, retries, polished approval UI, multi-entity support. That's a paid multi-week engagement.

Your version (v1):
- **One entity type** — companies only (not people/companies/products)
- **One or two data sources** — not "defined sources" plural
- **Simple review** — a status column in Google Sheets, not a custom approval UI
- **Google Sheets as the "CRM"** — not a real database
- **Basic error handling** — n8n's built-in retry/error workflow, not enterprise logging

This is still the same *architecture* the client wanted (research → structured LLM output → confidence/sources → human review → handoff). It's just sized to ship in days, not weeks.

---

## PHASE 0 — Setup (30–45 min)

1. **n8n account.** Use n8n Cloud free tier (no server management — better for a first build) at n8n.io. If you'd rather self-host later for cost reasons, do that on build #2, not this one.
2. **Get API keys you'll need:**
   - **Search/data source:** Tavily (you already used this in Marketiki AI, so you know the API) — sign up at tavily.com, free tier is enough for a pilot.
   - **LLM:** Anthropic API key (console.anthropic.com) — using Claude here is a deliberate choice since the original job specifically asked for Claude, so it strengthens your showcase story.
   - **Google account** with Sheets access (you already have this).
3. **Create two Google Sheets tabs** in one spreadsheet:
   - `Pending Review` — where raw AI-generated briefings land
   - `Approved Briefings` — where approved ones get copied to

---

## PHASE 1 — Define the input and output schema (do this on paper first)

Before touching n8n, write down exactly what goes in and what comes out. This prevents the most common stall point (redesigning the JSON schema mid-build).

**Input (what a user submits):**
- Company name (text)
- Company website or LinkedIn URL (text, optional — helps narrow search)

**Output (the structured briefing):**
```json
{
  "company_name": "",
  "overview": { "text": "", "confidence": "verified | inferred", "source_url": "" },
  "industry": { "text": "", "confidence": "", "source_url": "" },
  "key_people": [{ "name": "", "role": "", "confidence": "", "source_url": "" }],
  "recent_news": [{ "headline": "", "summary": "", "confidence": "", "source_url": "" }],
  "review_status": "Pending"
}
```

Keep this schema fixed before you build — every node downstream depends on it.

---

## PHASE 2 — Build the input trigger

1. In n8n, create a new workflow named `Entity Briefing Pilot — Intake`.
2. Add a **Form Trigger** node (n8n native — no custom code needed).
3. Configure two fields: `Company Name` (required), `Website/LinkedIn URL` (optional).
4. Test it: submit the form once, confirm the data lands in the node's output panel.

This is your "input trigger or form for capturing basic details" — done with zero custom code.

---

## PHASE 3 — Build the research/lookup step

1. Add an **HTTP Request node**, configured to call the Tavily Search API.
2. Pass the company name (from Phase 2) as the search query — e.g., `"{{Company Name}} company overview industry"`.
3. Run a second HTTP Request for recent news — query `"{{Company Name}} news"`.
4. Test both calls independently first. Confirm you're getting real search results with URLs back, not errors — this is the step most likely to need debugging (API key issues, rate limits).

*This satisfies "API-based lookups" and "web/search-based research steps."*

---

## PHASE 4 — Build the LLM structuring step (the core of the pilot)

1. Add an **Anthropic/Claude node** (n8n has a native Claude node — use it, not a raw HTTP call, since it handles auth cleanly).
2. Write the system prompt carefully. Key instruction to include explicitly:
   > "You will receive raw search results about a company. Extract and structure the information into the exact JSON schema provided. For every field, mark `confidence` as `verified` only if the search results directly state it with a source URL. Mark `inferred` if you are reasoning/estimating rather than reading it directly. Never leave a field blank — write 'insufficient data' if nothing is found."
3. Pass in: the search results from Phase 3 + the JSON schema from Phase 1 as the prompt's structure instruction.
4. Set the node to request JSON output mode if available, or instruct strict JSON-only output in the prompt.
5. Test with 2–3 real company names. Check: does the JSON parse cleanly? Are confidence tags actually being applied correctly, not just defaulted to "verified" everywhere?

*This is the part of the job spec that's hardest and most valuable to prove you can do — budget the most debugging time here.*

---

## PHASE 5 — Source capture and confidence tagging

This is mostly already handled by the prompt in Phase 4, but add a verification layer:

1. Add a small **Code node** (JavaScript, n8n native) that checks: does every field have a non-empty `source_url` when `confidence = "verified"`? If a field claims "verified" but has no source URL, flag it as `inferred` instead, programmatically — don't fully trust the LLM's self-labeling.

*This one detail — not blindly trusting the LLM's own confidence claim — is a real, demonstrable engineering judgment call worth mentioning later in your LinkedIn writeup.*

---

## PHASE 6 — Human review step (simplified)

Skip building a custom approval UI — use Google Sheets as the review interface:

1. Add a **Google Sheets node** — append the structured output (Phase 5) as a new row in the `Pending Review` tab, with `review_status` set to "Pending."
2. You (or a reviewer) manually open the sheet, read the row, and change the status cell to "Approved" or "Rejected."
3. Build a **second, separate n8n workflow**: `Entity Briefing Pilot — Approval Sync`.
   - Trigger: **Schedule Trigger** (e.g., every 10 minutes) or a manual trigger button for the demo.
   - Add a **Google Sheets node** reading the `Pending Review` tab, filtered to `review_status = Approved`.
   - Add a second **Google Sheets node** that appends those rows to `Approved Briefings`.

*This is a legitimate, working version of "human review stage where generated fields can be checked, edited, approved, or rejected" — it's just spreadsheet-based instead of custom UI, which is an honest and explainable scope decision.*

---

## PHASE 7 — Error handling and logging

1. On the HTTP Request nodes (Phase 3), enable n8n's built-in **retry on fail** (3 retries, exponential backoff — it's a checkbox setting, not custom code).
2. Add an **Error Trigger** node at the workflow level — route any failure to a Google Sheets `Error Log` tab or a Slack/email alert.
3. Test failure paths deliberately: submit a company name that returns zero search results, confirm the workflow doesn't silently die — it should log the failure clearly.

---

## PHASE 8 — Test with real examples

Run the full pipeline end-to-end on 3–5 real companies (pick ones you can fact-check yourself, so you can verify the LLM's accuracy):
- Note where the confidence tagging was right vs. wrong
- Note where the search results were too thin
- Fix the prompt or search query based on what you find — this iteration is expected and normal, not a sign something's broken

---

## PHASE 9 — Document and package for your portfolio

This is the step people skip and it's the one that actually makes this a credibility asset:

1. **Screenshot the n8n canvas** — both workflows, clean and labeled.
2. **Record a 60–90 second screen capture**: submit a form, show the Pending Review row appear, approve it, show it land in Approved Briefings.
3. **Write a short README** (similar structure to your other 3 projects): problem, architecture, tools used, what's scoped for v1 vs. what a full build would add (CRM integration, multi-entity support, custom approval UI).
4. **Be explicit about the scope cut** in your writeup — "v1 pilot, here's what a production build would add" reads as engineering judgment, not as a limitation to hide.

---

## Realistic time estimate
- Phases 0–2: half a day
- Phases 3–5 (the real learning curve): 1–2 days, expect debugging
- Phases 6–8: half a day
- Phase 9: half a day

**Total: 3–4 focused days**, not weeks — if you get stuck longer than a day on any single phase, that's the signal to simplify further (e.g., cut to one data field) rather than push through.
