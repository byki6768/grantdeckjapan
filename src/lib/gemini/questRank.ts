import { GoogleGenAI } from "@google/genai";
import type { MockGrant } from "@/lib/grants/mockGrants";
import {
  checklistForLang,
  type QuestMatchInput,
} from "@/lib/grants/questMatch";
import {
  isRetryableGeminiError,
  orderedModelsForAttempt,
} from "@/lib/gemini/models";

/** Polite pause between Gemini failover attempts (ms). Never burst the API. */
const GEMINI_FAILOVER_GAP_MS = Number(
  process.env.GEMINI_FAILOVER_GAP_MS ?? "2500",
);

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function rankGrantsWithGemini(
  grants: MockGrant[],
  input: QuestMatchInput,
): Promise<{ grantIds: string[]; checklist: string[]; model?: string } | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !grants.length) return null;

  const ai = new GoogleGenAI({ apiKey });
  const models = orderedModelsForAttempt();
  const gapMs = Math.max(GEMINI_FAILOVER_GAP_MS, 1500);

  const catalog = grants.slice(0, 20).map((g) => ({
    id: g.id,
    category: g.category,
    kind: g.kind,
    titleJa: g.titleJa,
    maxAmountJpy: g.maxAmountJpy,
    foreignerEligible: g.foreignerEligible,
    deadlineAt: g.deadlineAt,
    eligibilityQuoteJa: g.eligibilityQuoteJa,
    deadlineQuoteJa: g.deadlineQuoteJa,
    prefectureCode: g.prefectureCode ?? null,
    tokyoAreaCode: g.tokyoAreaCode ?? null,
    topicKeys: g.topicKeys ?? [],
  }));

  const prompt = [
    "You rank Japanese subsidy/grant/support/investment/hiring programs for a founder.",
    "Prefer regional matches when a prefecture or city is specified.",
    "Never invent new grants. Only reorder the provided IDs.",
    "Keep eligibility_quote_ja / deadline_quote_ja untouched (do not rewrite).",
    'Return strict JSON: {"rankedIds":["..."],"checklist":["step1","step2","step3"]}',
    `Language for checklist: ${input.lang}`,
    `Readiness 0-100: ${input.readiness}`,
    `Category: ${input.category ?? "any"}`,
    `Deadline filter: ${input.deadlineFilter}`,
    `Foreigner focus: ${input.foreignerFocus}`,
    `Nationwide: ${input.nationwide}`,
    `Prefecture: ${input.prefectureCode ?? "any"}`,
    `Area code: ${input.tokyoAreaCode ?? "any"}`,
    `Catalog: ${JSON.stringify(catalog)}`,
  ].join("\n");

  let lastError: unknown = null;

  for (let i = 0; i < models.length; i += 1) {
    const model = models[i]!;
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          temperature: 0.2,
        },
      });

      const text = response.text?.trim();
      if (!text) {
        lastError = new Error(`empty response from ${model}`);
        if (i < models.length - 1) await sleep(gapMs);
        continue;
      }

      const parsed = JSON.parse(text) as {
        rankedIds?: string[];
        checklist?: string[];
      };
      const known = new Set(grants.map((g) => g.id));
      const rankedIds = (parsed.rankedIds ?? []).filter((id) => known.has(id));
      const checklist =
        Array.isArray(parsed.checklist) && parsed.checklist.length >= 3
          ? parsed.checklist.slice(0, 3)
          : checklistForLang(input.lang);

      return {
        grantIds: rankedIds.length ? rankedIds : grants.map((g) => g.id),
        checklist,
        model,
      };
    } catch (error) {
      lastError = error;
      if (!isRetryableGeminiError(error)) {
        break;
      }
      // Connection / overload / not-found → wait, then try the next model.
      if (i < models.length - 1) await sleep(gapMs);
    }
  }

  if (process.env.NODE_ENV !== "production" && lastError) {
    console.warn(
      "[gemini] all models failed",
      models,
      lastError instanceof Error ? lastError.message : lastError,
    );
  }
  return null;
}
