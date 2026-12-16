import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const locales = ["ja", "en", "ko"];

function flatten(obj, prefix = "", out = new Set()) {
  if (obj === null || typeof obj !== "object" || Array.isArray(obj)) {
    out.add(prefix);
    return out;
  }
  for (const [key, value] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === "object" && !Array.isArray(value)) {
      flatten(value, next, out);
    } else {
      out.add(next);
    }
  }
  return out;
}

const maps = Object.fromEntries(
  locales.map((locale) => {
    const raw = readFileSync(join(root, "src", "i18n", `${locale}.json`), "utf8");
    return [locale, flatten(JSON.parse(raw))];
  }),
);

const baseline = [...maps.ja].sort();
let failed = false;

for (const locale of locales) {
  const keys = maps[locale];
  const missing = baseline.filter((key) => !keys.has(key));
  const extra = [...keys].filter((key) => !maps.ja.has(key)).sort();

  if (missing.length || extra.length) {
    failed = true;
    console.error(`[i18n] parity failure in ${locale}.json`);
    if (missing.length) console.error("  missing:", missing.join(", "));
    if (extra.length) console.error("  extra:", extra.join(", "));
  } else {
    console.log(`[i18n] ${locale}.json OK (${keys.size} keys)`);
  }
}

if (failed) {
  process.exit(1);
}

console.log("[i18n] ja/en/ko key parity verified.");
