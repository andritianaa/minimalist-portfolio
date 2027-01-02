import { Actions } from "@/components/site/actions";
import { Landscape } from "@/components/site/landscape";
import type { Calendar } from "@/lib/counts";
import type { Lang } from "@/lib/languages";
import type { Labels, Site } from "@/lib/site";

type Props = { site: Site; calendar: Calendar; lang: Lang; t: Labels };

export function Hero({ site, calendar, lang, t }: Props) {
  return (
    <section className="hero panel screen" id="top">
      <div className="hero-words">
        <h1>{site.hero.name}</h1>
        <div className="hero-side">
          <p className="hero-role">{site.hero.role}</p>
          <p className="hero-lead">{site.hero.lead}</p>
          <Actions contact={site.contact} t={t} place="hero" />
          <p className="hero-status">{site.hero.status}</p>
        </div>
      </div>
      {site.display.sections.landscape && Object.keys(calendar).length ? (
        <Landscape calendar={calendar} lang={lang} t={t} caption={site.hero.landscape} />
      ) : null}
    </section>
  );
}
