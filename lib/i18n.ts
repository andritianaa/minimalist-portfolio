import en from "@/content/en.json";
import fr from "@/content/fr.json";

// Français et anglais ont exactement la même forme : content/fr.json fait foi.
export type Content = typeof fr;
export type Lang = "fr" | "en";

export const LANGS: Lang[] = ["en", "fr"];
export const DEFAULT_LANG: Lang = "en";
export const LANG_COOKIE = "lang";
export const SITE_URL = "https://andritiana.araylab.com";

const contents: Record<Lang, Content> = { fr, en };

export const isLang = (value: string | undefined): value is Lang =>
  value === "fr" || value === "en";

export const getContent = (lang: Lang): Content => contents[lang];
