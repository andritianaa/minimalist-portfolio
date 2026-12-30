import type { MetadataRoute } from "next";

import { LANGS, SITE_URL } from "@/lib/i18n";

export default function sitemap(): MetadataRoute.Sitemap {
  const languages = Object.fromEntries(LANGS.map((l) => [l, `${SITE_URL}/${l}`]));
  return LANGS.map((l) => ({
    url: `${SITE_URL}/${l}`,
    changeFrequency: "weekly",
    alternates: { languages },
  }));
}
