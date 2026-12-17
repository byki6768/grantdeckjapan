import { NextResponse } from "next/server";
import {
  PREFECTURE_LABELS,
  WAVE1_CITY_CODES,
  WAVE1_PREFECTURES,
  type AreaRow,
  type PrefectureCode,
} from "@/lib/areas/types";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import {
  getSupabaseAnonServerClient,
  getSupabaseServiceClient,
} from "@/lib/supabase/server";

const WAVE1_CITY_SET = new Set<string>(WAVE1_CITY_CODES);

function mapRow(row: {
  code: string;
  prefecture_code: string;
  area_type: string | null;
  name_ja: string;
  name_en: string | null;
  name_ko: string | null;
  picker_visible: boolean | null;
}): AreaRow | null {
  const pref = row.prefecture_code as PrefectureCode;
  if (!WAVE1_PREFECTURES.includes(pref)) return null;
  return {
    code: row.code,
    prefectureCode: pref,
    areaType: row.area_type || "city",
    nameJa: row.name_ja,
    nameEn: row.name_en || row.name_ja,
    nameKo: row.name_ko || row.name_ja,
    pickerVisible: Boolean(row.picker_visible),
  };
}

export async function GET(request: Request) {
  const ip = clientIp(request);
  const limited = rateLimit(`areas:${ip}`, 60, 60_000);
  if (!limited.ok) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  const url = new URL(request.url);
  const prefParam = url.searchParams.get("prefecture");
  const prefecture =
    prefParam && WAVE1_PREFECTURES.includes(prefParam as PrefectureCode)
      ? (prefParam as PrefectureCode)
      : null;

  const client = getSupabaseServiceClient() ?? getSupabaseAnonServerClient();
  if (!client) {
    return NextResponse.json({
      ok: true,
      mode: "fallback",
      prefectures: WAVE1_PREFECTURES.map((code) => ({
        code,
        ...PREFECTURE_LABELS[code],
      })),
      areas: [],
    });
  }

  let query = client
    .from("tokyo_areas")
    .select(
      "code,prefecture_code,area_type,name_ja,name_en,name_ko,picker_visible",
    )
    .eq("picker_visible", true)
    .in("prefecture_code", WAVE1_PREFECTURES)
    .order("name_ja", { ascending: true });

  if (prefecture) {
    query = query.eq("prefecture_code", prefecture);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 },
    );
  }

  const mapped = (data ?? [])
    .map(mapRow)
    .filter((row): row is AreaRow => Boolean(row));

  // Wave-1 non-Tokyo cities: only major cities; Tokyo keeps full picker_visible set.
  const areas = mapped.filter((area) => {
    if (area.prefectureCode === "TOKYO") return true;
    return WAVE1_CITY_SET.has(area.code);
  });

  return NextResponse.json({
    ok: true,
    mode: "live",
    prefectures: WAVE1_PREFECTURES.map((code) => ({
      code,
      ...PREFECTURE_LABELS[code],
    })),
    areas,
  });
}
