import { NextResponse } from "next/server";
import { z } from "zod";
import { rankGrantsWithGemini } from "@/lib/gemini/questRank";
import type { MockGrant } from "@/lib/grants/mockGrants";
import {
  checklistForLang,
  matchGrantsLocally,
} from "@/lib/grants/questMatch";
import { clientIp, rateLimit } from "@/lib/rateLimit";

const schema = z.object({
  category: z
    .enum([
      "startup",
      "it_dx",
      "foreigner",
      "tokyo_local",
      "contest",
      "employment",
      "jobs",
      "gacha",
    ])
    .nullable()
    .optional(),
  readiness: z.number().min(0).max(100).default(55),
  deadlineFilter: z
    .enum(["ai", "d7", "month", "quarter", "always"])
    .default("ai"),
  nationwide: z.boolean().default(true),
  prefectureCode: z
    .enum(["TOKYO", "KANAGAWA", "CHIBA", "SAITAMA"])
    .nullable()
    .optional(),
  tokyoAreaCode: z.string().nullable().optional(),
  foreignerFocus: z.boolean().default(false),
  lang: z.enum(["ja", "en", "ko"]).default("ja"),
});

export async function POST(request: Request) {
  const ip = clientIp(request);
  const limited = rateLimit(`quest:${ip}`, 20, 60_000);
  if (!limited.ok) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid_body", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const input = {
    category: parsed.data.category ?? null,
    readiness: parsed.data.readiness,
    deadlineFilter: parsed.data.deadlineFilter,
    nationwide: parsed.data.nationwide,
    prefectureCode: parsed.data.prefectureCode ?? null,
    tokyoAreaCode: parsed.data.tokyoAreaCode ?? null,
    foreignerFocus:
      parsed.data.foreignerFocus || parsed.data.category === "foreigner",
    lang: parsed.data.lang,
  };

  try {
    const local = await matchGrantsLocally(input);
    let grants: MockGrant[] = local.grants;
    let checklist = checklistForLang(input.lang);
    let mode: "gemini" | "live" | "mock" = local.mode;

    let usedModel: string | undefined;
    const gemini = input.category === "jobs" ? null : await rankGrantsWithGemini(grants, input);
    if (gemini) {
      const byId = new Map(grants.map((g) => [g.id, g]));
      const ordered = gemini.grantIds
        .map((id) => byId.get(id))
        .filter((g): g is MockGrant => Boolean(g));
      const rest = grants.filter((g) => !gemini.grantIds.includes(g.id));
      grants = [...ordered, ...rest].slice(0, 12);
      checklist = gemini.checklist;
      mode = "gemini";
      usedModel = gemini.model;
    }

    return NextResponse.json({
      ok: true,
      mode,
      model: usedModel ?? null,
      grants,
      checklist,
      // Quotes stay on each grant — never invented server-side.
    });
  } catch {
    const local = await matchGrantsLocally(input);
    return NextResponse.json({
      ok: true,
      mode: "mock",
      grants: local.grants,
      checklist: checklistForLang(input.lang),
    });
  }
}
