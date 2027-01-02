import github from "@/content/github.json";
import site from "@/content/site.json";
import { API_URL } from "@/lib/api";
import type { Calendar } from "@/lib/counts";
import type { Lang } from "@/lib/i18n";

export type Site = (typeof site)["fr"];
export type Project = Site["work"]["projects"][number];
export type JourneyItem = Site["journey"]["items"][number];
export type Job = Site["journey"]["items"][1]["jobs"][number];

// Pendant la construction, le contenu livré avec le code suffit. Ensuite, une
// API muette doit faire échouer la mise à jour : Next garde alors la dernière
// page connue, au lieu de revenir au contenu d'origine.
const building =
  process.env.NEXT_PHASE === "phase-production-build" ||
  process.env.NODE_ENV === "development";

async function read<T>(path: string, seconds: number, fallback: T): Promise<T> {
  if (!API_URL) return fallback;
  try {
    const res = await fetch(API_URL + path, {
      next: { revalidate: seconds },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    return (await res.json()) as T;
  } catch (error) {
    if (building) return fallback;
    throw error;
  }
}

export async function getSite(lang: Lang): Promise<Site> {
  const { content } = await read<{ content: Record<Lang, Site> }>(
    "/v1/content",
    60,
    { content: site as Record<Lang, Site> },
  );
  return content[lang];
}

export const getCalendar = (): Promise<Calendar> =>
  read<Calendar>("/v1/github", 3600, github);
