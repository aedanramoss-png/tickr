import { NextResponse } from "next/server";
import { getSnapshot } from "@/lib/marketData";

// ============================================================
//  Scheduled refresh (Vercel Cron backstop)
// ------------------------------------------------------------
//  Hit on a schedule (see vercel.json) shortly after the US open
//  so the day's written summary is generated even if no visitor
//  has loaded the site yet. Generation is idempotent: if the
//  summary for today already exists it's a no-op.
//
//  Security: when CRON_SECRET is set, Vercel sends it as a Bearer
//  token; we reject anything else. (Locally you can call it with
//  `Authorization: Bearer <secret>` or omit the secret entirely.)
// ============================================================

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = request.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const snapshot = await getSnapshot();
  return NextResponse.json({
    ok: true,
    tradingDay: snapshot.summary.tradingDay,
    label: snapshot.summary.label,
    score: snapshot.summary.score,
    generatedAt: snapshot.summary.generatedAt,
    mock: snapshot.mock,
  });
}
