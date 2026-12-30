import { notFound } from "next/navigation";

import { Behaviour } from "@/components/site/behaviour";
import { Contact } from "@/components/site/contact";
import { Header } from "@/components/site/header";
import { Hero } from "@/components/site/hero";
import { PrintCv } from "@/components/site/print-cv";
import { About, Community, Craft, Journey, Numbers, Posts, Stack } from "@/components/site/story";
import { Work } from "@/components/site/work";
import { isLang } from "@/lib/i18n";
import { labels } from "@/lib/labels";
import { getCalendar, getSite } from "@/lib/site";

// Une publication dans l'administration est visible en une minute.
export const revalidate = 60;

export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const [site, calendar] = await Promise.all([getSite(lang), getCalendar()]);
  const t = labels[lang];
  return (
    <>
      <a className="skip" href="#projects">{t.skip}</a>
      <Header site={site} lang={lang} t={t} />
      <main>
        <Hero site={site} calendar={calendar} lang={lang} t={t} />
        <About about={site.about} />
        <Work work={site.work} t={t} />
        <Numbers numbers={site.numbers} calendar={calendar} lang={lang} />
        {site.craft ? <Craft craft={site.craft} calendar={calendar} lang={lang} /> : null}
        <Journey journey={site.journey} calendar={calendar} lang={lang} t={t} />
        <Stack stack={site.stack} />
        <Community community={site.community} />
        <Posts posts={site.posts} t={t} />
        <Contact site={site} t={t} />
      </main>
      <Behaviour />
      <PrintCv cv={site.contact.cv} lang={lang} />
    </>
  );
}
