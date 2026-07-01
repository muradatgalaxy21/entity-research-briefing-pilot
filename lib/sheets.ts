import { google } from "googleapis";

// READ-ONLY by construction: this is the only Google scope requested, and the
// service account is shared on the sheet as Viewer. There is no write path
// anywhere in this app — writes happen exclusively inside n8n.
const SCOPES = ["https://www.googleapis.com/auth/spreadsheets.readonly"];

export type TabKey = "pending" | "approved";

// One sheet row mapped header→value. Values are raw strings as stored by n8n.
export type BriefingRow = Record<string, string>;

function getAuth() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  // Render's env UI stores newlines as the literal two chars `\n`; un-escape.
  const key = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!email || !key) {
    throw new Error(
      "Missing GOOGLE_SERVICE_ACCOUNT_EMAIL or GOOGLE_PRIVATE_KEY env vars"
    );
  }
  return new google.auth.JWT({ email, key, scopes: SCOPES });
}

function tabName(tab: TabKey): string {
  return tab === "approved"
    ? process.env.SHEET_TAB_APPROVED || "Approved Briefings"
    : process.env.SHEET_TAB_PENDING || "Pending Review";
}

// Reads a whole tab and returns rows keyed by the header row. Empty -> [].
export async function readTab(tab: TabKey): Promise<BriefingRow[]> {
  const spreadsheetId = process.env.GOOGLE_SHEET_ID;
  if (!spreadsheetId) throw new Error("Missing GOOGLE_SHEET_ID env var");

  const sheets = google.sheets({ version: "v4", auth: getAuth() });
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: tabName(tab),
  });

  const values = res.data.values ?? [];
  if (values.length < 2) return []; // header only or empty

  const [header, ...rows] = values;
  return rows.map((row) => {
    const obj: BriefingRow = {};
    header.forEach((h, i) => {
      obj[String(h).trim()] = row[i] != null ? String(row[i]) : "";
    });
    return obj;
  });
}
