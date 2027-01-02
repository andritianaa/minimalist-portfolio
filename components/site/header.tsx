import { ThemeToggle } from "@/components/site/actions";
import { LanguageMenu } from "@/components/site/language-menu";
import { asset } from "@/lib/api";
import type { Lang } from "@/lib/languages";
import type { Labels, Site } from "@/lib/site";

export function Header({ site, lang, t }: { site: Site; lang: Lang; t: Labels }) {
  const { sections, themes } = site.display;
  const languages = site.display.languages as Lang[];
  return (
    <header className="top">
      <a className="mark" href="#top" aria-label={`${site.hero.name}, ${t.home}`}>
        {site.hero.name}
      </a>
      <nav className="top-links" aria-label={t.menuLabel}>
        {sections.projects ? <a href="#projects">{t.menuProjects}</a> : null}
        {sections.journey ? <a href="#journey">{t.menuJourney}</a> : null}
        <a href="#contact">{t.menuContact}</a>
      </nav>
      <div className="top-tools">
        {languages.length > 1 ? <LanguageMenu lang={lang} languages={languages} t={t} /> : null}
        {themes === "both" ? <ThemeToggle t={t} /> : null}
        <a className="btn btn-small" href={asset(site.contact.cv)} download data-track="cv" data-target="menu">
          {t.menuCv}
        </a>
      </div>
    </header>
  );
}
