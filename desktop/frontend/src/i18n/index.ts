import type { Locale } from "../types/models";
import { de } from "./de";
import { en } from "./en";
import type { Translations } from "./types";
import { tr } from "./tr";

export type { Translations };

const DICTS: Record<Locale, Translations> = { tr, en, de };

export function getTranslations(locale: Locale): Translations {
  return DICTS[locale] ?? en;
}

export function formatMessage(
  template: string,
  vars: Record<string, string | number>
): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) =>
    k in vars ? String(vars[k]) : `{${k}}`
  );
}
