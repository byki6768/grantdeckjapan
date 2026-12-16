import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

const schema = z.object({
  userId: z.string().uuid(),
  nickname: z.string().min(1).max(64),
  identifier: z.string().min(1).max(160).optional(),
  isGuest: z.boolean().default(false),
  preferredLocale: z.enum(["ja", "en", "ko"]).default("ja"),
  profileTraits: z.record(z.string(), z.unknown()).optional(),
});

export async function POST(request: Request) {
  const ip = clientIp(request);
  const limited = rateLimit(`sync:${ip}`, 40, 60_000);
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

  const row = {
    id: parsed.data.userId,
    nickname: parsed.data.nickname,
    identifier: parsed.data.identifier ?? parsed.data.nickname,
    auth_provider: parsed.data.isGuest ? "anonymous" : "email",
    is_guest: parsed.data.isGuest,
    preferred_locale: parsed.data.preferredLocale,
    origin_app: "grantdeck",
    last_active_at: new Date().toISOString(),
    expires_at: parsed.data.isGuest
      ? new Date(Date.now() + 72 * 3600_000).toISOString()
      : null,
    profile_traits: parsed.data.profileTraits ?? {},
  };

  const { error } = await client.from("app_users").upsert(row, {
    onConflict: "id",
  });

  if (error) {
    return NextResponse.json({
      ok: true,
      mode: "local-fallback",
      message: error.message,
    });
  }

  return NextResponse.json({ ok: true, mode: "live" });
}
