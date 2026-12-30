import { NextResponse, type NextRequest } from "next/server";

type Lang = "fr" | "en";

// Langue préférée du navigateur : français s'il passe avant l'anglais dans
// Accept-Language, anglais dans tous les autres cas.
function browserLang(header: string | null): Lang {
  const first = (header ?? "")
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().toLowerCase().split(";");
      const q = params.find((p) => p.trim().startsWith("q="));
      return { lang: tag.split("-")[0], q: q ? Number(q.split("=")[1]) || 0 : 1 };
    })
    .filter((p) => p.q > 0 && (p.lang === "fr" || p.lang === "en"))
    .sort((a, b) => b.q - a.q)[0];
  return first?.lang === "fr" ? "fr" : "en";
}

// « / » et « /2026 » (l'édition précédente) gardent leur adresse et affichent
// la bonne langue. Le choix du visiteur (cookie) l'emporte sur le navigateur.
export function middleware(request: NextRequest) {
  const chosen = request.cookies.get("lang")?.value;
  const lang =
    chosen === "fr" || chosen === "en"
      ? chosen
      : browserLang(request.headers.get("accept-language"));
  const base = request.nextUrl.pathname === "/" ? "" : "/2026";
  return NextResponse.rewrite(new URL(`${base}/${lang}`, request.url), {
    headers: { Vary: "Accept-Language, Cookie" },
  });
}

export const config = { matcher: ["/", "/2026"] };
