import { ThemeToggle } from "@/components/site/actions";
import { LanguageMenu } from "@/components/site/language-menu";
import { asset } from "@/lib/api";
import type { Lang } from "@/lib/i18n";
import type { Labels } from "@/lib/labels";
import type { Site } from "@/lib/site";

export function Header({ site, lang, t }: { site: Site; lang: Lang; t: Labels }) {
  return (
    <header className="top">
      <a className="mark" href="#top" aria-label={`${site.hero.name}, ${t.home}`}>
        {site.hero.name}
      </a>
      <nav className="top-links" aria-label={t.menu}>
        <a href="#projects">{t.projects}</a>
        <a href="#journey">{t.journey}</a>
        <a href="#contact">{t.contact}</a>
      </nav>
      <div className="top-tools">
        <LanguageMenu lang={lang} t={t} />
        <ThemeToggle t={t} />
        <a className="btn btn-small" href={asset(site.contact.cv)} download data-track="cv" data-target="menu">
          CV
        </a>
      </div>
    </header>
  );
}
