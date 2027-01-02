import { notFound } from "next/navigation";

import { Behaviour } from "@/components/site/behaviour";
import { Contact } from "@/components/site/contact";
import { Header } from "@/components/site/header";
import { Hero } from "@/components/site/hero";
import { PrintCv } from "@/components/site/print-cv";
import { About, Community, Craft, Journey, Posts, Stack, Strengths } from "@/components/site/story";
import { Work } from "@/components/site/work";
import { isLang } from "@/lib/languages";
import { getCalendar, getSite } from "@/lib/site";

// Une publication dans l'administration est visible en une minute.
export const revalidate = 60;

export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const [site, calendar] = await Promise.all([getSite(lang), getCalendar()]);
  const t = site.labels;
  const shown = site.display.sections;
  return (
    <>
      <a className="skip" href="#main">{t.skip}</a>
      <Header site={site} lang={lang} t={t} />
      <main id="main">
        <Hero site={site} calendar={calendar} lang={lang} t={t} />
        {shown.about ? <About about={site.about} /> : null}
        {shown.projects ? <Work work={site.work} t={t} /> : null}
        {shown.strengths ? <Strengths about={site.about} t={t} /> : null}
        {shown.craft ? <Craft craft={site.craft} calendar={calendar} lang={lang} /> : null}
        {shown.journey ? <Journey journey={site.journey} calendar={calendar} lang={lang} t={t} /> : null}
        {shown.stack ? <Stack stack={site.stack} /> : null}
        {shown.community ? <Community community={site.community} /> : null}
        {shown.posts ? <Posts posts={site.posts} t={t} /> : null}
        <Contact site={site} t={t} />
      </main>
      <Behaviour />
      <PrintCv cv={site.contact.cv} picture={site.contact.cvPrint} />
    </>
  );
}
