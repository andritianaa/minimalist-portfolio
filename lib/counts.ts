import type { Lang } from "@/lib/languages";

/** Une valeur par jour depuis le 1er janvier, rangée par année. */
export type Calendar = Record<string, number[]>;

export const sum = (days: number[]): number => days.reduce((a, b) => a + b, 0);

export const totalOf = (calendar: Calendar): number =>
  Object.values(calendar).reduce((total, days) => total + sum(days), 0);

const SPACED = ["fr", "ru", "pl"];
const DOTTED = ["de", "es", "pt", "it", "tr", "id", "vi"];

/** 11743 devient « 11 743 », « 11.743 » ou « 11,743 », pareil au serveur et au navigateur. */
export const grouped = (n: number, lang: Lang): string =>
  String(n).replace(/\B(?=(\d{3})+$)/g, SPACED.includes(lang) ? "\u202f" : DOTTED.includes(lang) ? "." : ",");

/** Remplace {total} et {2026} par les vrais nombres de contributions. */
export const withCounts = (text: string, calendar: Calendar, lang: Lang): string =>
  text.replace(/\{(total|\d{4})\}/g, (_, key: string) =>
    grouped(key === "total" ? totalOf(calendar) : sum(calendar[key] ?? []), lang),
  );
