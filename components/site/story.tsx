import Image from "next/image";

import { ArrowIcon } from "@/components/site/icons";
import { asset } from "@/lib/api";
import { grouped, sum, withCounts, type Calendar } from "@/lib/counts";
import type { Lang } from "@/lib/i18n";
import type { Labels } from "@/lib/labels";
import { heights, ridgePath } from "@/lib/ridge";
import type { Job, Site } from "@/lib/site";

export function About({ about }: { about: Site["about"] }) {
  return (
    <section className="block about" data-section="about">
      <div className="lead-row">
        <h2 className="rise">{about.title}</h2>
        <p className="rise statement">{about.text}</p>
      </div>
      <div className="strengths">
        {about.strengths.map((s) => (
          <div key={s.title} className="strength rise">
            <h3>{s.title}</h3>
            <p>{s.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Numbers({ numbers, calendar, lang }: { numbers: Site["numbers"]; calendar: Calendar; lang: Lang }) {
  const [first, ...rest] = numbers.items;
  if (!first) return null;
  return (
    <section className="numbers panel ember screen" data-section="numbers">
      <h2 className="rise">{numbers.title}</h2>
      <p className="figure rise">
        <strong>{withCounts(first.value, calendar, lang)}</strong>
        <span>{first.label}</span>
      </p>
      <div className="figures">
        {rest.map((n) => (
          <p key={n.label} className="rise">
            <strong>{withCounts(n.value, calendar, lang)}</strong>
            <span>{n.label}</span>
          </p>
        ))}
      </div>
    </section>
  );
}

// Avant et avec l'IA, à la même échelle : l'écart se voit au lieu de se dire.
export function Craft({ craft, calendar, lang }: { craft: Site["craft"]; calendar: Calendar; lang: Lang }) {
  const sides = [craft.before, craft.after].map((side) => ({ ...side, days: calendar[side.year] ?? [] }));
  const peak = Math.max(1, ...sides.flatMap((s) => heights(s.days)));
  return (
    <section className="craft panel screen" data-section="craft">
      <div className="lead-row">
        <h2 className="rise">{craft.title}</h2>
        <p className="rise statement">{craft.text}</p>
      </div>
      <div className="craft-sides">
        {sides.map((s) => (
          <figure key={s.year} className="craft-side">
            <figcaption className="rise">
              <strong>{grouped(sum(s.days), lang)}</strong>
              <span>{s.label}</span>
            </figcaption>
            <svg viewBox="0 0 1000 160" preserveAspectRatio="none" aria-hidden="true">
              <path d={ridgePath(heights(s.days), peak, 1000, 160)} />
            </svg>
          </figure>
        ))}
      </div>
    </section>
  );
}

function JobDetail({ job, t, open }: { job: Job; t: Labels; open: boolean }) {
  return (
    <details className="job" open={open}>
      <summary>
        <span className="job-role">{job.role}</span>
        <span>{job.company}</span>
        <span className="job-period">{job.period}</span>
      </summary>
      <div className="job-body">
        <ul aria-label={t.details}>
          {job.points.map((p) => (
            <li key={p.text}>
              {p.link ? (
                <a href={p.link} target="_blank" rel="noreferrer" data-track="project" data-target={p.name}>{p.name}</a>
              ) : null}
              {p.link ? <br /> : null}
              {p.text}
            </li>
          ))}
        </ul>
        <p className="tech">{job.tech.join(", ")}</p>
      </div>
    </details>
  );
}

type JourneyProps = { journey: Site["journey"]; calendar: Calendar; lang: Lang; t: Labels };

// Chaque année porte sa propre crête : la même que dans le paysage d'accueil.
export function Journey({ journey, calendar, lang, t }: JourneyProps) {
  const peak = Math.max(1, ...Object.values(calendar).flatMap((d) => heights(d)));
  return (
    <section className="block" id="journey" data-section="journey">
      <h2 className="rise">{journey.title}</h2>
      <ol className="years">
        {journey.items.map((item, at) => {
          // Deux étapes la même année : la crête ne se montre qu'une fois.
          const days = journey.items[at - 1]?.year === item.year ? undefined : calendar[item.year];
          const shape = item.image ? (item.wide ? "year year-land" : "year") : "year year-wide";
          return (
            <li key={item.year + item.title} className={shape}>
              <div className="year-head">
                <p className="year-num">{item.year}</p>
                {days ? (
                  <figure className="year-ridge rise">
                    <svg viewBox="0 0 1000 160" preserveAspectRatio="none" aria-hidden="true">
                      <path d={ridgePath(heights(days), peak, 1000, 160)} />
                    </svg>
                    <figcaption>{grouped(sum(days), lang)} {t.contributions}</figcaption>
                  </figure>
                ) : null}
              </div>
              <div className="year-body">
                <h3 className="rise">{item.title}</h3>
                <p className="rise">{withCounts(item.text, calendar, lang)}</p>
                {item.jobs.map((job, i) => <JobDetail key={job.company} job={job as Job} t={t} open={i === 0} />)}
              </div>
              {item.image ? (
                <div className="year-photo rise">
                  <Image src={asset(item.image)} alt={item.alt} width={1000} height={item.wide ? 578 : 1000} sizes="(min-width: 1000px) 42vw, 100vw" />
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function Stack({ stack }: { stack: Site["stack"] }) {
  const withIcons = stack.groups.filter((g) => g.items.some((i) => i.icon));
  const plain = stack.groups.filter((g) => !g.items.some((i) => i.icon));
  return (
    <section className="block stack" data-section="stack">
      <h2 className="rise">{stack.title}</h2>
      {withIcons.map((g) => (
        <div key={g.title} className="tools rise">
          <h3>{g.title}</h3>
          <ul>
            {g.items.map((i) => (
              <li key={i.name}>
                {i.icon ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={asset(i.icon)} alt="" width={28} height={28} loading="lazy" className={i.mono ? "mono" : undefined} />
                ) : null}
                {i.name}
              </li>
            ))}
          </ul>
        </div>
      ))}
      <div className="ideas">
        {plain.map((g) => (
          <div key={g.title} className="rise">
            <h3>{g.title}</h3>
            <p>{g.items.map((i) => i.name).join(", ")}</p>
          </div>
        ))}
        <div className="rise">
          <h3>{stack.languagesTitle}</h3>
          <p>{stack.languages.map((l) => `${l.name} (${l.level})`).join(", ")}</p>
        </div>
      </div>
    </section>
  );
}

export function Community({ community }: { community: Site["community"] }) {
  return (
    <section className="block community" data-section="community">
      <div className="community-photos">
        {community.photos.map((p) => (
          <Image key={p.image} className="rise" src={asset(p.image)} alt={p.alt} width={1308} height={876} sizes="(min-width: 1000px) 55vw, 100vw" />
        ))}
      </div>
      <div>
        <h2 className="rise">{community.title}</h2>
        <ul>
          {community.items.map((c) => (
            <li key={c.name} className="rise">
              <h3>{c.role}, {c.name}</h3>
              <p>{c.text}</p>
              <p className="tech">{c.period}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Posts({ posts, t }: { posts: Site["posts"]; t: Labels }) {
  return (
    <section className="block posts" data-section="posts">
      <h2 className="rise">{posts.title}</h2>
      <ul className="posts-row">
        {posts.items.map((p) => (
          <li key={p.link} className="rise">
            <a href={p.link} target="_blank" rel="noreferrer" data-track="post" data-target={p.title} aria-label={`${p.title} (${t.opens})`}>
              <span className="post-shot">
                <Image src={asset(p.image)} alt="" width={800} height={800} sizes="(min-width: 1000px) 32vw, 48vw" />
              </span>
              <span className="post-title">{p.title}<ArrowIcon /></span>
              <span className="tech">{p.date}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
