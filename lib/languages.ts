// Les langues possibles. Celles du site et sa langue par défaut se choisissent
// dans le back office, à la page Affichage.
export const LANGUAGES = {
  en: { name: "English", locale: "en_US" },
  zh: { name: "中文", locale: "zh_CN" },
  hi: { name: "हिन्दी", locale: "hi_IN" },
  es: { name: "Español", locale: "es_ES" },
  fr: { name: "Français", locale: "fr_FR" },
  ar: { name: "العربية", locale: "ar_SA" },
  bn: { name: "বাংলা", locale: "bn_BD" },
  pt: { name: "Português", locale: "pt_PT" },
  ru: { name: "Русский", locale: "ru_RU" },
  ur: { name: "اردو", locale: "ur_PK" },
  id: { name: "Bahasa Indonesia", locale: "id_ID" },
  de: { name: "Deutsch", locale: "de_DE" },
  ja: { name: "日本語", locale: "ja_JP" },
  tr: { name: "Türkçe", locale: "tr_TR" },
  ko: { name: "한국어", locale: "ko_KR" },
  vi: { name: "Tiếng Việt", locale: "vi_VN" },
  it: { name: "Italiano", locale: "it_IT" },
  pl: { name: "Polski", locale: "pl_PL" },
} as const;

export type Lang = keyof typeof LANGUAGES;
export const LANG_COOKIE = "lang";

export const isLang = (value: string | undefined): value is Lang =>
  value !== undefined && Object.hasOwn(LANGUAGES, value);

export const direction = (lang: Lang): "rtl" | "ltr" => (lang === "ar" || lang === "ur" ? "rtl" : "ltr");

// L'édition 2026 n'existe que dans ces deux langues.
export const LANGS_2026 = ["en", "fr"] as const;
export type Lang2026 = (typeof LANGS_2026)[number];
export const isLang2026 = (value: string | undefined): value is Lang2026 => value === "en" || value === "fr";

/** La langue préférée du navigateur parmi celles du site, sinon celle par défaut. */
export function pickLang<T extends string>(header: string | null, among: readonly T[], fallback: T): T {
  const wanted = (header ?? "")
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().toLowerCase().split(";");
      const q = params.find((p) => p.trim().startsWith("q="));
      return { lang: tag.split("-")[0], q: q ? Number(q.split("=")[1]) || 0 : 1 };
    })
    .filter((p) => p.q > 0)
    .sort((a, b) => b.q - a.q);
  for (const { lang } of wanted) {
    const found = among.find((l) => l === lang);
    if (found) return found;
  }
  return fallback;
}
