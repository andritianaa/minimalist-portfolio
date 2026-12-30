import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk } from "next/font/google";
import { notFound } from "next/navigation";

import { isLang, LANGS, SITE_URL } from "@/lib/i18n";
import { getSite } from "@/lib/site";

import "../site.css";

const hanken = Hanken_Grotesk({ subsets: ["latin", "latin-ext"], display: "swap", variable: "--font" });

type Props = { params: Promise<{ lang: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => LANGS.map((lang) => ({ lang }));

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f5f5" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0908" },
  ],
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const { seo, hero } = await getSite(lang);
  const image = lang === "fr" ? "/og/2027-fr.jpg" : "/og/2027-en.jpg";
  return {
    metadataBase: new URL(SITE_URL),
    title: seo.title,
    description: seo.description,
    authors: [{ name: hero.name, url: SITE_URL }],
    alternates: { canonical: `/${lang}`, languages: { fr: "/fr", en: "/en", "x-default": "/" } },
    openGraph: {
      title: seo.title, description: seo.description, url: `/${lang}`, siteName: hero.name,
      locale: lang === "fr" ? "fr_FR" : "en_US", type: "profile",
      images: [{ url: image, width: 1200, height: 630, alt: `${hero.name}, ${hero.role}` }],
    },
    twitter: { card: "summary_large_image", title: seo.title, description: seo.description, images: [image] },
  };
}

export default async function SiteLayout({ children, params }: Props & { children: React.ReactNode }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const { hero, contact, socials } = await getSite(lang);
  const person = {
    "@context": "https://schema.org", "@type": "Person", name: hero.name, jobTitle: hero.role, url: SITE_URL,
    email: `mailto:${contact.email}`, sameAs: socials.map((s) => s.url),
    address: { "@type": "PostalAddress", addressLocality: "Antananarivo", addressCountry: "MG" },
  };
  return (
    <html lang={lang} className={hanken.variable} suppressHydrationWarning>
      <head>
        {/* Avant le premier rendu : le dernier choix du visiteur, sinon celui de
            son appareil. « js » n'autorise les entrées animées qu'avec un script. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(c){c.add("js");var t;try{t=localStorage.getItem("theme")}catch(e){}if(t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches)c.add("dark")})(document.documentElement.classList)`,
          }}
        />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(person).replace(/</g, "\\u003c") }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
