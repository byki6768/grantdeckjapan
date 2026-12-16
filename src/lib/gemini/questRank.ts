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

export async function rankGrantsWithGemini(
  grants: MockGrant[],
  input: QuestMatchInput,
): Promise<{ grantIds: string[]; checklist: string[]; model?: string } | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !grants.length) return null;

  const ai = new GoogleGenAI({ apiKey });
  const models = orderedModelsForAttempt();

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
  }));

  const prompt = [
    "You rank Japanese subsidy/grant programs for a founder.",
    "Never invent new grants. Only reorder the provided IDs.",
    "Keep eligibility_quote_ja / deadline_quote_ja untouched (do not rewrite).",
    'Return strict JSON: {"rankedIds":["..."],"checklist":["step1","step2","step3"]}',
    `Language for checklist: ${input.lang}`,
    `Readiness 0-100: ${input.readiness}`,
    `Category: ${input.category ?? "any"}`,
    `Deadline filter: ${input.deadlineFilter}`,
    `Foreigner focus: ${input.foreignerFocus}`,
    `Catalog: ${JSON.stringify(catalog)}`,
  ].join("\n");

  let lastError: unknown = null;

  for (const model of models) {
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
      // Connection / overload / not-found → try the next model in sequence.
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
