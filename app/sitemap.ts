import type { MetadataRoute } from "next";

import { getLanguages } from "@/lib/site";
import { SITE_URL } from "@/lib/site-url";

export const revalidate = 60;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const all = await getLanguages();
  const languages = Object.fromEntries(all.map((l) => [l, `${SITE_URL}/${l}`]));
  return all.map((l) => ({ url: `${SITE_URL}/${l}`, changeFrequency: "weekly", alternates: { languages } }));
}
