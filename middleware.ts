import { NextResponse, type NextRequest } from "next/server";

import { API_URL } from "@/lib/api";
import { isLang, isLang2026, LANG_COOKIE, LANGS_2026, pickLang, type Lang } from "@/lib/languages";
import defaults from "@/content/languages.json";

type Choice = { languages: Lang[]; defaultLanguage: Lang };

let known = defaults as Choice;
let readAt = 0;

// Les langues choisies dans le back office, relues une fois par minute. Quand
// l'API se tait, les dernières connues servent encore.
async function choice(): Promise<Choice> {
  if (!API_URL || Date.now() - readAt < 60_000) return known;
  readAt = Date.now();
  try {
    const res = await fetch(`${API_URL}/v1/languages`, { signal: AbortSignal.timeout(2000) });
    if (res.ok) known = (await res.json()) as Choice;
  } catch {}
  return known;
}

// « / » et « /2026 » (l'édition précédente) gardent leur adresse et affichent
// la bonne langue. Le choix du visiteur (cookie) l'emporte sur le navigateur.
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const chosen = request.cookies.get(LANG_COOKIE)?.value;
  const accepted = request.headers.get("accept-language");
  const show = (path: string) =>
    NextResponse.rewrite(new URL(path, request.url), { headers: { Vary: "Accept-Language, Cookie" } });

  if (pathname === "/2026") return show(`/2026/${isLang2026(chosen) ? chosen : pickLang(accepted, LANGS_2026, "en")}`);

  const { languages, defaultLanguage } = await choice();
  if (pathname === "/") return show(`/${languages.find((l) => l === chosen) ?? pickLang(accepted, languages, defaultLanguage)}`);

  const lang = pathname.slice(1);
  if (languages.some((l) => l === lang)) return NextResponse.next();
  // Une langue retirée mène à l'accueil ; toute autre adresse n'existe pas.
  if (isLang(lang)) return NextResponse.redirect(new URL("/", request.url));
  return NextResponse.rewrite(new URL("/not/found", request.url));
}

export const config = { matcher: ["/", "/:page([^./]+)"] };
