import { NextRequest, NextResponse } from "next/server";
import { readTab, TabKey } from "@/lib/sheets";

// Always fetch fresh — the demo shows rows appearing live.
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const tabParam = req.nextUrl.searchParams.get("tab");
  const tab: TabKey = tabParam === "approved" ? "approved" : "pending";

  try {
    const rows = await readTab(tab);
    return NextResponse.json({ tab, rows });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: "Failed to read sheet", detail: message },
      { status: 500 }
    );
  }
}
