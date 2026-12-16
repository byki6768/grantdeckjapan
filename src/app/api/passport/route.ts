import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

const getSchema = z.object({
  userId: z.string().uuid(),
});

const deleteSchema = z.object({
  userId: z.string().uuid(),
  grantId: z.string().uuid(),
});

export async function GET(request: Request) {
  const ip = clientIp(request);
  if (!rateLimit(`passport-get:${ip}`, 60, 60_000).ok) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  const { searchParams } = new URL(request.url);
  const parsed = getSchema.safeParse({ userId: searchParams.get("userId") });
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_query" }, { status: 400 });
  }

  const client = getSupabaseServiceClient();
  if (!client) {
    return NextResponse.json({ ok: true, mode: "mock", entries: [] });
  }

  const { data, error } = await client
    .from("user_grant_passports")
    .select("*")
    .eq("user_id", parsed.data.userId)
    .order("torn_at", { ascending: false });

  if (error) {
    return NextResponse.json({
      ok: true,
      mode: "local-fallback",
      message: error.message,
      entries: [],
    });
  }

  return NextResponse.json({ ok: true, mode: "live", entries: data ?? [] });
}

export async function DELETE(request: Request) {
  const ip = clientIp(request);
  if (!rateLimit(`passport-del:${ip}`, 30, 60_000).ok) {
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
    return NextResponse.json({ ok: true, mode: "mock", deleted: true });
  }

  const { error } = await client
    .from("user_grant_passports")
    .delete()
    .eq("user_id", parsed.data.userId)
    .eq("grant_id", parsed.data.grantId);

  if (error) {
    return NextResponse.json({
      ok: true,
      mode: "local-fallback",
      message: error.message,
    });
  }

  return NextResponse.json({ ok: true, mode: "live", deleted: true });
}
