import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { getSupabaseServiceClient } from "@/lib/supabase/server";
import {
  FALLBACK_GRADIENTS,
  canCallUnsplash,
  getMemoryPhoto,
  recordUnsplashCall,
  setMemoryPhoto,
  unsplashHourlyRemaining,
  type CachedPhoto,
} from "@/lib/unsplash/memoryCache";
import { UNSPLASH_REMAINING_ABORT } from "@/lib/unsplash/policy";

const bodySchema = z.object({
  query: z.string().min(2).max(120).default("tokyo office architecture"),
  orientation: z.enum(["landscape", "portrait", "squarish"]).default("landscape"),
});

function attribution(photo: CachedPhoto) {
  const params = new URLSearchParams({
    utm_source: "grantdeck_japan",
    utm_medium: "referral",
  });
  return {
    creditText: `Photo by ${photo.photographerName} on Unsplash`,
    photographerHref: `${photo.photographerUrl}?${params.toString()}`,
    unsplashHref: `${photo.unsplashUrl}?${params.toString()}`,
  };
}

function fallback(query: string) {
  const key = query.toLowerCase().includes("office")
    ? "office"
    : query.toLowerCase().includes("startup")
      ? "startup"
      : "default";
  return NextResponse.json({
    fallback: true,
    ...FALLBACK_GRADIENTS[key],
    query,
  });
}

async function readCache(query: string, orientation: string) {
  const memory = getMemoryPhoto(query, orientation);
  if (memory) return memory;

  const client = getSupabaseServiceClient() ?? null;
  const anonUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const reader =
    client ??
    (anonUrl && anonKey
      ? (await import("@supabase/supabase-js")).createClient(anonUrl, anonKey)
      : null);
  if (!reader) return null;

  const { data } = await reader
    .from("unsplash_photo_cache")
    .select("*")
    .ilike("query_key", query)
    .eq("orientation", orientation)
    .order("fetched_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!data) {
    const { data: anyHit } = await reader
      .from("unsplash_photo_cache")
      .select("*")
      .in("app_scope", ["shared", "grantdeck"])
      .eq("orientation", orientation)
      .order("fetched_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!anyHit) return null;
    const photo: CachedPhoto = {
      photoId: anyHit.photo_id,
      regularUrl: anyHit.regular_url,
      smallUrl: anyHit.small_url,
      blurHash: anyHit.blur_hash,
      avgColor: anyHit.avg_color,
      altText: anyHit.alt_text,
      photographerName: anyHit.photographer_name,
      photographerUrl: anyHit.photographer_url,
      unsplashUrl: anyHit.unsplash_url,
      downloadLocation: anyHit.download_location,
      queryKey: anyHit.query_key,
      orientation: anyHit.orientation,
    };
    setMemoryPhoto(photo);
    return photo;
  }

  const photo: CachedPhoto = {
    photoId: data.photo_id,
    regularUrl: data.regular_url,
    smallUrl: data.small_url,
    blurHash: data.blur_hash,
    avgColor: data.avg_color,
    altText: data.alt_text,
    photographerName: data.photographer_name,
    photographerUrl: data.photographer_url,
    unsplashUrl: data.unsplash_url,
    downloadLocation: data.download_location,
    queryKey: data.query_key,
    orientation: data.orientation,
  };
  setMemoryPhoto(photo);
  return photo;
}

async function fetchUnsplash(query: string, orientation: string) {
  const accessKey = process.env.UNSPLASH_ACCESS_KEY;
  if (!accessKey || !canCallUnsplash()) return null;

  recordUnsplashCall();
  const url = new URL("https://api.unsplash.com/search/photos");
  url.searchParams.set("query", query);
  url.searchParams.set("orientation", orientation);
  url.searchParams.set("per_page", "1");
  url.searchParams.set("content_filter", "high");

  const res = await fetch(url, {
    headers: { Authorization: `Client-ID ${accessKey}` },
  });
  const remaining = Number(res.headers.get("x-ratelimit-remaining") ?? "99");
  if (!res.ok || remaining <= UNSPLASH_REMAINING_ABORT) return null;

  const json = (await res.json()) as {
    results?: Array<{
      id: string;
      blur_hash?: string;
      color?: string;
      alt_description?: string;
      urls: { regular: string; small: string };
      user: { name: string; links: { html: string } };
      links: { html: string; download_location?: string };
    }>;
  };
  const hit = json.results?.[0];
  if (!hit) return null;

  const photo: CachedPhoto = {
    photoId: hit.id,
    regularUrl: hit.urls.regular,
    smallUrl: hit.urls.small,
    blurHash: hit.blur_hash ?? null,
    avgColor: hit.color ?? null,
    altText: hit.alt_description ?? null,
    photographerName: hit.user.name,
    photographerUrl: hit.user.links.html,
    unsplashUrl: hit.links.html,
    downloadLocation: hit.links.download_location ?? null,
    queryKey: query,
    orientation,
  };

  const service = getSupabaseServiceClient();
  if (service) {
    await service.from("unsplash_photo_cache").upsert(
      {
        app_scope: "grantdeck",
        query_key: query,
        orientation,
        photo_id: photo.photoId,
        regular_url: photo.regularUrl,
        small_url: photo.smallUrl,
        blur_hash: photo.blurHash,
        avg_color: photo.avgColor,
        alt_text: photo.altText,
        photographer_name: photo.photographerName,
        photographer_url: photo.photographerUrl,
        unsplash_url: photo.unsplashUrl,
        download_location: photo.downloadLocation,
        fetched_at: new Date().toISOString(),
      },
      { onConflict: "query_key,orientation,photo_id" },
    );
  }

  setMemoryPhoto(photo);
  return photo;
}

async function resolvePhoto(query: string, orientation: string) {
  const cached = await readCache(query, orientation);
  if (cached) {
    return NextResponse.json({
      fallback: false,
      source: "cache",
      hourlyRemaining: unsplashHourlyRemaining(),
      ...cached,
      ...attribution(cached),
    });
  }

  try {
    const fresh = await fetchUnsplash(query, orientation);
    if (fresh) {
      return NextResponse.json({
        fallback: false,
        source: "unsplash",
        hourlyRemaining: unsplashHourlyRemaining(),
        ...fresh,
        ...attribution(fresh),
      });
    }
  } catch {
    /* graceful fallback */
  }

  return fallback(query);
}

export async function GET(request: Request) {
  const ip = clientIp(request);
  const limited = rateLimit(`photo:${ip}`, 60, 60_000);
  if (!limited.ok) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  const { searchParams } = new URL(request.url);
  const parsed = bodySchema.safeParse({
    query: searchParams.get("query") ?? undefined,
    orientation: searchParams.get("orientation") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_query" }, { status: 400 });
  }
  return resolvePhoto(parsed.data.query, parsed.data.orientation);
}

export async function POST(request: Request) {
  const ip = clientIp(request);
  const limited = rateLimit(`photo:${ip}`, 60, 60_000);
  if (!limited.ok) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  let json: unknown = {};
  try {
    json = await request.json();
  } catch {
    json = {};
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  return resolvePhoto(parsed.data.query, parsed.data.orientation);
}
