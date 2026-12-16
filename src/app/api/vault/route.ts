import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

const getSchema = z.object({
  userId: z.string().uuid(),
});

const putSchema = z.object({
  userId: z.string().uuid(),
  founderBio: z.string().max(8000).optional(),
  corporateInfo: z.string().max(8000).optional(),
  resumeDocs: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        type: z.string(),
      }),
    )
    .optional(),
  explorationHistory: z.array(z.unknown()).optional(),
  calendarSchedules: z.array(z.unknown()).optional(),
  alarmPrefs: z
    .object({
      d7: z.boolean(),
      d3: z.boolean(),
      d1: z.boolean(),
      h3: z.boolean(),
    })
    .optional(),
});

const deleteSchema = z.object({
  userId: z.string().uuid(),
});

export async function GET(request: Request) {
  const ip = clientIp(request);
  if (!rateLimit(`vault-get:${ip}`, 60, 60_000).ok) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  const { searchParams } = new URL(request.url);
  const parsed = getSchema.safeParse({ userId: searchParams.get("userId") });
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_query" }, { status: 400 });
  }

  const client = getSupabaseServiceClient();
  if (!client) {
    return NextResponse.json({ ok: true, mode: "mock", vault: null });
  }

  const { data, error } = await client
    .from("user_my_info_vault")
    .select("*")
    .eq("user_id", parsed.data.userId)
    .eq("app_name", "grantdeck")
    .maybeSingle();

  if (error) {
    return NextResponse.json({
      ok: true,
      mode: "local-fallback",
      message: error.message,
      vault: null,
    });
  }

  return NextResponse.json({ ok: true, mode: "live", vault: data });
}

export async function PUT(request: Request) {
  const ip = clientIp(request);
  if (!rateLimit(`vault-put:${ip}`, 40, 60_000).ok) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const parsed = putSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const client = getSupabaseServiceClient();
  if (!client) {
    return NextResponse.json({ ok: true, mode: "mock" });
  }

  const row = {
    user_id: parsed.data.userId,
    app_name: "grantdeck",
    founder_bio: parsed.data.founderBio ?? "",
    corporate_info: { text: parsed.data.corporateInfo ?? "" },
    resume_docs: parsed.data.resumeDocs ?? [],
    exploration_history: parsed.data.explorationHistory ?? [],
    calendar_schedules: parsed.data.calendarSchedules ?? [],
    alarm_prefs: parsed.data.alarmPrefs ?? {
      d7: true,
      d3: true,
      d1: true,
      h3: true,
    },
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await client
    .from("user_my_info_vault")
    .upsert(row, { onConflict: "user_id,app_name" })
    .select("*")
    .maybeSingle();

  if (error) {
    return NextResponse.json({
      ok: true,
      mode: "local-fallback",
      message: error.message,
    });
  }

  return NextResponse.json({ ok: true, mode: "live", vault: data });
}

export async function DELETE(request: Request) {
  const ip = clientIp(request);
  if (!rateLimit(`vault-del:${ip}`, 20, 60_000).ok) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const client = getSupabaseServiceClient();
  if (!client) {
    return NextResponse.json({ ok: true, mode: "mock" });
  }

  const { error } = await client
    .from("user_my_info_vault")
    .delete()
    .eq("user_id", parsed.data.userId)
    .eq("app_name", "grantdeck");

  if (error) {
    return NextResponse.json({
      ok: true,
      mode: "local-fallback",
      message: error.message,
    });
  }

  return NextResponse.json({ ok: true, mode: "live", deleted: true });
}
