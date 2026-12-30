import Image from "next/image";

import { ArrowIcon } from "@/components/site/icons";
import { asset } from "@/lib/api";
import type { Labels } from "@/lib/labels";
import type { Project, Site } from "@/lib/site";

const slug = (title: string) =>
  title.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-");

function Shot({ project, sizes }: { project: Project; sizes: string }) {
  return (
    <span className="shot">
      <Image src={asset(project.image)} alt="" width={1600} height={900} sizes={sizes} />
    </span>
  );
}

function ProjectLink({ project, t, children, className }: { project: Project; t: Labels; children: React.ReactNode; className: string }) {
  if (!project.link) return <div className={className}>{children}</div>;
  return (
    <a className={className} href={project.link} target="_blank" rel="noreferrer" data-track="project" data-target={project.title}
      aria-label={`${project.title} (${t.opens})`}>
      {children}
    </a>
  );
}

export function Work({ work, t }: { work: Site["work"]; t: Labels }) {
  const featured = work.projects.filter((p) => p.featured);
  const others = work.projects.filter((p) => !p.featured);
  return (
    <section className="block" id="projects" data-section="projects">
      <div className="lead-row">
        <h2 className="rise">{work.title}</h2>
        <p className="rise statement">{work.text}</p>
      </div>
      <div className="work">
        <ol className="work-names">
          {featured.map((p, i) => (
            <li key={p.title}>
              <a href={`#${slug(p.title)}`} data-name={slug(p.title)} data-on={i === 0 || undefined}>{p.title}</a>
            </li>
          ))}
        </ol>
        <div className="work-list">
          {featured.map((p) => (
            <article key={p.title} id={slug(p.title)} data-project data-look={p.title} className="project rise">
              <ProjectLink project={p} t={t} className="project-shot">
                <Shot project={p} sizes="(min-width: 1000px) 66vw, 100vw" />
              </ProjectLink>
              <div className="project-text">
                <h3>{p.title}</h3>
                <div>
                  <p className="project-line">{p.line}</p>
                  <p>{p.description}</p>
                  <p className="tech">{p.tech.join(", ")}</p>
                  {p.link ? (
                    <a className="go" href={p.link} target="_blank" rel="noreferrer" data-track="project" data-target={p.title}>
                      {new URL(p.link).hostname.replace("www.", "")}
                      <ArrowIcon />
                    </a>
                  ) : null}
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
      {others.length ? (
        <div className="more">
          <div className="lead-row">
            <h3 className="rise more-title">{work.more}</h3>
            <p className="rise statement">{work.moreText}</p>
          </div>
          <ul className="more-list">
            {others.map((p) => (
              <li key={p.title} className="rise">
                <ProjectLink project={p} t={t} className="more-item">
                  <Shot project={p} sizes="(min-width: 1000px) 22vw, 40vw" />
                  <span className="more-name">{p.title}</span>
                  <span className="more-text">
                    <span className="more-line">{p.line}</span>
                    <span className="tech">{p.tech.join(", ")}</span>
                  </span>
                  {p.link ? <ArrowIcon /> : <span />}
                </ProjectLink>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
