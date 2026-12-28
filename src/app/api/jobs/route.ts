import { NextResponse } from "next/server";
import { loadJobs } from "@/lib/jobs/loadJobs";
import { parseJobFilters, parseOffset } from "@/lib/jobs/query";
import { clientIp, rateLimit } from "@/lib/rateLimit";

export async function GET(request: Request) {
  const limited = rateLimit(`jobs:${clientIp(request)}`, 60, 60_000);
  if (!limited.ok) {
    return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
  }

  const params = new URL(request.url).searchParams;
  try {
    const result = await loadJobs(parseJobFilters(params), parseOffset(params.get("offset")));
    return NextResponse.json(result, {
      headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" },
    });
  } catch {
    return NextResponse.json({ ok: false, error: "jobs_unavailable" }, { status: 503 });
  }
}
