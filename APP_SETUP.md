# App + Hosting Setup

Companion to the pilot. Adds a branded Next.js front-end and moves n8n off
Cloud onto Render. See the root `README.md` for the workflow architecture.

```
[Next.js app on Render]
  ├── Submit tab  → /api/submit → n8n Webhook → workflow → Google Sheet
  └── Results tab → /api/sheet  → Google Sheets API (READ-ONLY)
```

---

## Part A — Self-host n8n on Render

1. **Postgres + service**: easiest path is this repo's `render.yaml`
   ("New → Blueprint"). It declares the Postgres DB and the `n8n` Docker
   service. Or create manually: Web Service → Docker image `n8nio/n8n` +
   a free Postgres + a 1GB disk at `/home/node/.n8n`.
2. **Secrets** (Render dashboard, marked `sync:false` in the blueprint):
   - `N8N_ENCRYPTION_KEY` — generate once: `openssl rand -hex 24`. Never change it.
   - `N8N_BASIC_AUTH_USER` / `N8N_BASIC_AUTH_PASSWORD`.
   - After first deploy, set `N8N_HOST` and `WEBHOOK_URL` to the service URL
     (e.g. `https://n8n-xxxx.onrender.com/`), then redeploy.
3. **Migrate workflows**: in n8n Cloud, export both workflows (Intake +
   Approval Sync) as JSON → import into the Render instance.
4. **Re-create credentials** (they do NOT export): Tavily, Anthropic/Claude,
   Google Sheets OAuth. Open each node and re-test.
5. **Convert the intake trigger** from **Form Trigger** to a **Webhook node**:
   - Method `POST`, give it a path (e.g. `entity-briefing`).
   - Add an **IF** node right after: `{{$json.body.secret}}` equals your
     `N8N_WEBHOOK_SECRET`. False branch → stop (reject).
   - Map `{{$json.body.companyName}}` / `{{$json.body.websiteUrl}}` into the
     downstream nodes where the form fields used to feed in.
   - Copy the node's **Production** webhook URL → that's `N8N_WEBHOOK_URL`.
6. **Cold-start note**: free tier sleeps after ~15 min (first hit ~30s). The
   blueprint puts n8n on `starter` to avoid this mid-demo; the app stays free.

---

## Part B — Next.js app

### Google read-only access
1. GCP Console → new project → enable **Google Sheets API**.
2. Create a **service account** → add a **JSON key** → download it.
3. Share the spreadsheet with the service-account email as **Viewer**.
4. From the JSON, copy `client_email` → `GOOGLE_SERVICE_ACCOUNT_EMAIL` and
   `private_key` → `GOOGLE_PRIVATE_KEY`. The app requests only the
   `spreadsheets.readonly` scope — it physically cannot write.

### Run locally
```bash
cp .env.example .env.local   # fill in all values
npm install
npm run dev                  # http://localhost:3000
```

### Deploy
Second Render Web Service (Node) from this repo — build `npm install &&
npm run build`, start `npm run start`. Set every env var from `.env.example`
in the dashboard.

---

## Verify (end-to-end)
1. n8n up, both workflows imported, all creds green; manual Intake run → row
   in `Pending Review`.
2. `curl -X POST <webhook> -d '{"companyName":"Stripe","secret":"<secret>"}'`
   → 200 + new row. Wrong secret → rejected.
3. App Submit tab → row lands in sheet.
4. App Results tab → row shows with confidence badges + source links;
   auto-refresh surfaces it. Toggle Pending/Approved.
5. Flip a row to Approved in the sheet → Approval Sync copies it → Approved
   toggle shows it.
