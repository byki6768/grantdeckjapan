/**
 * Gemini model failover / round-robin.
 * Prefer env `GEMINI_MODELS` (comma-separated, 5+), else a built-in free-tier friendly list.
 * `GEMINI_MODEL` (if set) is always tried first.
 */

export const DEFAULT_GEMINI_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
  "gemini-2.0-flash-lite",
  "gemini-2.5-pro",
  "gemini-flash-latest",
  "gemini-pro-latest",
] as const;

let roundRobinCursor = 0;

function uniqPreserveOrder(models: string[]) {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of models) {
    const model = raw.trim();
    if (!model || seen.has(model)) continue;
    seen.add(model);
    out.push(model);
  }
  return out;
}

export function resolveGeminiModels(): string[] {
  const fromList = (process.env.GEMINI_MODELS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const preferred = process.env.GEMINI_MODEL?.trim();
  const base =
    fromList.length >= 5
      ? fromList
      : [...fromList, ...DEFAULT_GEMINI_MODELS];

  const ordered = preferred
    ? [preferred, ...base.filter((m) => m !== preferred)]
    : base;

  const models = uniqPreserveOrder(ordered);
  // Guarantee at least 5 candidates even if env is sparse.
  return models.length >= 5
    ? models
    : uniqPreserveOrder([...models, ...DEFAULT_GEMINI_MODELS]);
}

/** Rotate the starting model across requests, then failover sequentially on errors. */
export function orderedModelsForAttempt(): string[] {
  const models = resolveGeminiModels();
  if (models.length <= 1) return models;
  const start = roundRobinCursor % models.length;
  roundRobinCursor = (roundRobinCursor + 1) % models.length;
  return [...models.slice(start), ...models.slice(0, start)];
}

export function isRetryableGeminiError(error: unknown): boolean {
  if (!error) return true;
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : JSON.stringify(error);
  const lower = message.toLowerCase();

  // Connection / capacity / quota style failures → try next model.
  const patterns = [
    "fetch failed",
    "econnreset",
    "econnrefused",
    "etimedout",
    "socket",
    "network",
    "unavailable",
    "overloaded",
    "high demand",
    "resource_exhausted",
    "rate limit",
    "quota",
    "429",
    "500",
    "502",
    "503",
    "504",
    "499",
    "deadline",
    "timeout",
    "internal error",
    "server error",
    "model_not_found",
    "not found",
    "is not found",
    "not supported",
  ];
  return patterns.some((p) => lower.includes(p));
}
