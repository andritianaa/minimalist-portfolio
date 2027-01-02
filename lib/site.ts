import github from "@/content/github.json";
import site from "@/content/site.json";
import { API_URL } from "@/lib/api";
import type { Calendar } from "@/lib/counts";
import type { Lang, Lang2026 } from "@/lib/languages";

type Texts = (typeof site)["en"];
type Shared = Pick<typeof site, "display" | "settings" | "theme">;
type Content = Shared & { edition2026: Record<Lang2026, Edition2026> } & Partial<Record<Lang, Texts>>;

export type Site = Texts & Shared;
export type Edition2026 = (typeof site)["edition2026"]["en"];
export type Labels = Site["labels"];
export type Theme = Site["theme"];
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

const getContent = async (): Promise<Content> =>
  (await read<{ content: Content }>("/v1/content", 60, { content: site })).content;

// Un texte pas encore traduit se montre dans la langue par défaut.
function translated<T>(value: T, fallback: T): T {
  if (typeof value === "string") return (value || fallback) as T;
  if (Array.isArray(value) && Array.isArray(fallback))
    return value.map((item, i) => (i in fallback ? translated(item, fallback[i]) : item)) as T;
  if (value && typeof value === "object" && fallback && typeof fallback === "object")
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, translated(item, (fallback as Record<string, unknown>)[key])]),
    ) as T;
  return value;
}

export async function getSite(lang: Lang): Promise<Site> {
  const content = await getContent();
  const { display, settings, theme } = content;
  const main = content[display.defaultLanguage as Lang] ?? site.en;
  const texts = content[lang];
  return { ...(texts && texts !== main ? translated(texts, main) : main), display, settings, theme };
}

export const getLanguages = async (): Promise<Lang[]> => (await getContent()).display.languages as Lang[];

export const getEdition2026 = async (lang: Lang2026): Promise<Edition2026> => (await getContent()).edition2026[lang];

export const getCalendar = (): Promise<Calendar> =>
  read<Calendar>("/v1/github", 300, github);
