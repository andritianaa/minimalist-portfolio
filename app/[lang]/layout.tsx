import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "../globals.css";
import { notFound } from "next/navigation";

import { getContent, isLang, LANGS, SITE_URL } from "@/lib/i18n";

const inter = Inter({
  subsets: ["latin"],
  display: "swap", // Améliore le chargement des polices
});

type Props = { params: Promise<{ lang: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => LANGS.map((lang) => ({ lang }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const content = getContent(lang);
  const ogImage = lang === "fr" ? "/og-image.png" : "/og-image-en.png";

  return {
    title: `${content.hero.firstName} ${content.hero.lastName} - ${content.hero.current.domain} | Portfolio`,
    description: `${content.hero.tagline} ${content.hero.highlights.join(", ")}. ${content.ui.basedIn} ${content.hero.location}. ${content.hero.availability}.`,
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
    metadataBase: new URL(SITE_URL), // Remplacer par votre domaine
    alternates: {
      canonical: `/${lang}`,
      languages: { fr: "/fr", en: "/en", "x-default": "/" },
    },
    openGraph: {
      title: `${content.hero.firstName} ${content.hero.lastName} - ${content.hero.current.domain}`,
      description: `${content.hero.tagline} ${content.hero.highlights.join(", ")}. ${content.ui.basedIn} ${content.hero.location}. ${content.hero.availability}.`,
      url: `${SITE_URL}/${lang}`,
      siteName: `${content.hero.firstName} ${content.hero.lastName} Portfolio`,
      locale: lang === "fr" ? "fr_FR" : "en_US",
      type: "website",
      images: [
        {
          url: ogImage, // Créer une image 1200x630px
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
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    verification: {
      google: "votre-code-google-search-console", // Ajouter votre code
    },
  };
}

export default async function RootLayout({
  children,
  params,
}: Props & { children: React.ReactNode }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();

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
