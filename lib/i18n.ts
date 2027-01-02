import en from "@/content/en.json";
import fr from "@/content/fr.json";

// Français et anglais ont exactement la même forme : content/fr.json fait foi.
export type Content = typeof fr;
export type Lang = "fr" | "en";

export const LANGS: Lang[] = ["en", "fr"];
export const DEFAULT_LANG: Lang = "en";
export const LANG_COOKIE = "lang";

// L'adresse publique : celle du réglage, sinon celle que Vercel donne au projet.
const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (vercelHost ? `https://${vercelHost}` : "http://localhost:3000")
).replace(/\/+$/, "");

const contents: Record<Lang, Content> = { fr, en };

export const isLang = (value: string | undefined): value is Lang =>
  value === "fr" || value === "en";

export const getContent = (lang: Lang): Content => contents[lang];
