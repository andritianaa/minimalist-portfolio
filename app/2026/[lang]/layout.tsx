import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "../../globals.css";
import { notFound } from "next/navigation";

import { asset } from "@/lib/api";
import { isLang2026, LANGS_2026 } from "@/lib/languages";
import { SITE_URL } from "@/lib/site-url";
import { getEdition2026 } from "@/lib/site";

const inter = Inter({
  subsets: ["latin"],
  display: "swap", // Améliore le chargement des polices
});

type Props = { params: Promise<{ lang: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => LANGS_2026.map((lang) => ({ lang }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang2026(lang)) notFound();
  const content = await getEdition2026(lang);
  const ogImage = asset(content.meta.shareImage);

  return {
    title: `${content.hero.firstName} ${content.hero.lastName} - ${content.hero.current.domain} | Portfolio`,
    description: `${content.hero.tagline} ${content.hero.highlights.join(", ")}. ${content.ui.basedIn} ${content.hero.location}.`,
    keywords: [
      ...content.hero.expertise,
      ...content.ui.keywords,
    ],
    authors: [{ name: `${content.hero.firstName} ${content.hero.lastName}` }],
    creator: `${content.hero.firstName} ${content.hero.lastName}`,
    publisher: `${content.hero.firstName} ${content.hero.lastName}`,
    formatDetection: {
      email: false,
      address: false,
      telephone: false,
    },
    metadataBase: new URL(SITE_URL),
    alternates: {
      canonical: `/2026/${lang}`,
      languages: { fr: "/2026/fr", en: "/2026/en", "x-default": "/2026" },
    },
    openGraph: {
      title: `${content.hero.firstName} ${content.hero.lastName} - ${content.hero.current.domain}`,
      description: `${content.hero.tagline} ${content.hero.highlights.join(", ")}. ${content.ui.basedIn} ${content.hero.location}.`,
      url: `${SITE_URL}/2026/${lang}`,
      siteName: `${content.hero.firstName} ${content.hero.lastName} Portfolio`,
      locale: lang === "fr" ? "fr_FR" : "en_US",
      type: "website",
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: `${content.hero.firstName} ${content.hero.lastName} - ${content.hero.current.domain}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${content.hero.firstName} ${content.hero.lastName} - ${content.hero.current.domain}`,
      description: `${content.hero.tagline} ${content.hero.highlights.join(", ")}.`,
      images: [ogImage],
    },
    // L'édition 2026 reste consultable, mais les moteurs montrent la nouvelle.
    robots: { index: false, follow: true },
  };
}

export default async function RootLayout({
  children,
  params,
}: Props & { children: React.ReactNode }) {
  const { lang } = await params;
  if (!isLang2026(lang)) notFound();

  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        {/* Preconnect pour les domaines externes */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />

        {/* Thème appliqué avant le premier rendu : sombre par défaut, sinon le
            dernier choix du visiteur. La page ne clignote donc jamais. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("theme");document.documentElement.classList.toggle("dark",t?t==="dark":true)}catch(e){document.documentElement.classList.add("dark")}`,
          }}
        />

        {/* Theme Color */}
        <meta
          name="theme-color"
          content="#000000"
          media="(prefers-color-scheme: dark)"
        />
        <meta
          name="theme-color"
          content="#ffffff"
          media="(prefers-color-scheme: light)"
        />
      </head>
      <body className={inter.className}>{children}</body>
    </html>
  );
}
