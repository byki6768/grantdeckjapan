import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

const schema = z.object({
  userId: z.string().uuid(),
  grantId: z.string().min(1),
  checklist: z
    .array(
      z.object({
        id: z.string(),
        label: z.string(),
        done: z.boolean(),
      }),
    )
    .default([]),
  stampLabel: z.string().default("APPLIED / COMMITTED"),
  xp: z.number().int().positive().default(150),
  badge: z.string().default("Grant Pioneer"),
});

export async function POST(request: Request) {
  const ip = clientIp(request);
  const limited = rateLimit(`tear:${ip}`, 30, 60_000);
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
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const client = getSupabaseServiceClient();
  if (!client) {
    return NextResponse.json({ ok: true, mode: "mock" });
  }

  const { userId, grantId, checklist, stampLabel, xp, badge } = parsed.data;

  // Mock grant IDs (non-UUID) cannot be stored against grants FK — skip DB write.
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      grantId,
    );

  try {
    if (isUuid) {
      await client.from("user_grant_passports").upsert(
        {
          user_id: userId,
          grant_id: grantId,
          torn_at: new Date().toISOString(),
          stamp_label: stampLabel,
          xp_awarded: xp,
          checklist,
        },
        { onConflict: "user_id,grant_id" },
      );
    }

    const { data, error } = await client.rpc("award_user_xp", {
      p_user_id: userId,
      p_xp: xp,
      p_badge: badge,
    });

    if (error) {
      return NextResponse.json({
        ok: true,
        mode: "local-fallback",
        message: error.message,
      });
    }

    return NextResponse.json({
      ok: true,
      mode: "live",
      award: data?.[0] ?? data,
      passportSaved: isUuid,
    });
  } catch (error) {
    return NextResponse.json({
      ok: true,
      mode: "local-fallback",
      message: error instanceof Error ? error.message : "unknown",
    });
  }
}
