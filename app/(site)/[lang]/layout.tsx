import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk } from "next/font/google";
import { notFound } from "next/navigation";

import { asset } from "@/lib/api";
import { colours, themeCss } from "@/lib/colours";
import { direction, isLang, LANGUAGES } from "@/lib/languages";
import { SITE_URL } from "@/lib/site-url";
import { getLanguages, getSite, type Site } from "@/lib/site";

import "../site.css";

const hanken = Hanken_Grotesk({ subsets: ["latin", "latin-ext"], display: "swap", variable: "--font" });

// Le dernier choix du visiteur, sinon le thème par défaut : celui de son
// appareil ou un thème fixe. Sans choix possible, le thème du site s'impose.
function firstTheme({ themes, defaultTheme }: Site["display"]): string {
  const device = 'matchMedia("(prefers-color-scheme: dark)").matches';
  const first = defaultTheme === "dark" ? "true" : defaultTheme === "light" ? "false" : device;
  const dark = themes === "dark" ? "true" : themes === "light" ? "false" : `t?t==="dark":${first}`;
  return `(function(c){c.add("js");var t;try{t=localStorage.getItem("theme")}catch(e){}if(${dark})c.add("dark")})(document.documentElement.classList)`;
}

type Props = { params: Promise<{ lang: string }> };

// Une langue ajoutée dans le back office se construit à sa première visite.
export const generateStaticParams = async () => (await getLanguages()).map((lang) => ({ lang }));

export async function generateViewport({ params }: Props): Promise<Viewport> {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const { theme, display } = await getSite(lang);
  const { light, dark } = colours(theme);
  const first = display.themes === "both" ? display.defaultTheme : display.themes;
  if (first !== "system") return { themeColor: (first === "dark" ? dark : light).background };
  return {
    themeColor: [
      { media: "(prefers-color-scheme: light)", color: light.background },
      { media: "(prefers-color-scheme: dark)", color: dark.background },
    ],
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const { seo, hero, settings, display } = await getSite(lang);
  const images = seo.shareImage ? [asset(seo.shareImage)] : [];
  return {
    metadataBase: new URL(SITE_URL),
    title: seo.title,
    description: seo.description,
    authors: [{ name: hero.name, url: SITE_URL }],
    alternates: { canonical: `/${lang}`, languages: { ...Object.fromEntries(display.languages.map((l) => [l, `/${l}`])), "x-default": "/" } },
    openGraph: {
      title: seo.title, description: seo.description, url: `/${lang}`, siteName: hero.name,
      locale: LANGUAGES[lang].locale, type: "profile",
      images: images.map((url) => ({ url, width: 1200, height: 630, alt: `${hero.name}, ${hero.role}` })),
    },
    twitter: { card: "summary_large_image", title: seo.title, description: seo.description, images },
    ...(settings.favicon ? { icons: { icon: asset(settings.favicon) } } : {}),
  };
}

export default async function SiteLayout({ children, params }: Props & { children: React.ReactNode }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const { hero, contact, socials, settings, theme, display } = await getSite(lang);
  const person = {
    "@context": "https://schema.org", "@type": "Person", name: hero.name, jobTitle: hero.role, url: SITE_URL,
    email: `mailto:${contact.email}`, sameAs: socials.map((s) => s.url),
    address: { "@type": "PostalAddress", addressLocality: settings.city, addressCountry: settings.country },
  };
  return (
    <html lang={lang} dir={direction(lang)} className={hanken.variable} suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: themeCss(theme) }} />
        {/* Avant le premier rendu. « js » n'autorise les entrées animées qu'avec un script. */}
        <script dangerouslySetInnerHTML={{ __html: firstTheme(display) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(person).replace(/</g, "\\u003c") }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
