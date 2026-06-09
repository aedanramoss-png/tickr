import { NextResponse } from "next/server";
import { getSnapshot } from "@/lib/marketData";

// Always compute fresh on the server; the dial wants live-ish data and the
// summary cache lives inside getSnapshot (keyed by trading day).
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const snapshot = await getSnapshot();
    return NextResponse.json(snapshot, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (err) {
    console.error("[taurel] /api/market failed:", err);
    return NextResponse.json(
      { error: "Failed to build market snapshot" },
      { status: 500 }
    );
  }
}
