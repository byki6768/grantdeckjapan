"use client";

import en from "@/i18n/en.json";
import ja from "@/i18n/ja.json";
import ko from "@/i18n/ko.json";
import { useAppStore, type Lang } from "@/store/useAppStore";

type Dictionary = typeof ja;

const dictionaries: Record<Lang, Dictionary> = {
  ja,
  en,
  ko,
};

function getByPath(obj: unknown, path: string): string {
  const parts = path.split(".");
  let current: unknown = obj;
  for (const part of parts) {
    if (current === null || typeof current !== "object") return path;
    current = (current as Record<string, unknown>)[part];
  }
  return typeof current === "string" ? current : path;
}

export function useI18n() {
  const lang = useAppStore((s) => s.lang);
  const cycleLang = useAppStore((s) => s.cycleLang);
  const dict = dictionaries[lang];

  const t = (key: string) => getByPath(dict, key);

  return { lang, cycleLang, t, dict };
}
