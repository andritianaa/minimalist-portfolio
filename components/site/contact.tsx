import { Actions, CopyEmail } from "@/components/site/actions";
import { Privacy } from "@/components/site/privacy";
import { API_URL } from "@/lib/api";
import { SITE_URL } from "@/lib/i18n";
import type { Labels } from "@/lib/labels";
import type { Site } from "@/lib/site";

export function Contact({ site, t }: { site: Site; t: Labels }) {
  return (
    <section className="contact panel screen" id="contact" data-section="contact">
      <div className="lead-row">
        <h2 className="rise">{site.contact.title}</h2>
        <p className="rise statement">{site.contact.text}</p>
      </div>
      <CopyEmail email={site.contact.email} t={t} plain />
      <Actions contact={site.contact} t={t} place="contact" />
      <footer className="foot">
        <p>© {new Date().getFullYear()} {site.hero.name}</p>
        <ul aria-label={t.elsewhere}>
          {site.socials.map((s) => (
            <li key={s.name}>
              <a href={s.url} target="_blank" rel="noreferrer" data-track="social" data-target={s.name}>{s.name}</a>
            </li>
          ))}
        </ul>
        <div className="foot-last">
          <p className="foot-old">
            {t.previous}{" "}
            <a href="/2026" target="_blank" rel="noreferrer">{new URL(SITE_URL).host}/2026</a>
          </p>
          {API_URL ? <Privacy t={t} /> : null}
        </div>
      </footer>
    </section>
  );
}
