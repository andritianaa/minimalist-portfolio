import { LOCALES, escape, newItem, newSection, paragraphs, place, titleOf } from "./model.js";

const item = (type, values) => ({ ...newItem(type), dates: undefined, ...values });
const link = (url) => ({ url: url ?? "", label: "", inlineLink: true });
const DEGREE = /bac|licen[cs]|master|ing[ée]nieur|engineer|degree|diplom|bachelor|doctor|universit|brevet|phd/i;

/** Ce que le portfolio sait déjà, rangé comme un CV. */
export function fromPortfolio(content, lang, address) {
  const t = content[lang], { settings } = content;
  const country = settings.country ? new Intl.DisplayNames([lang], { type: "region" }).of(settings.country) : "";
  const jobs = t.journey.items.flatMap((i) => i.jobs);
  const old = content.edition2026[lang]?.about.education ?? [];
  return {
    basics: { name: t.hero.name, headline: t.hero.role, email: t.contact.email, phone: t.contact.phone, location: [settings.city, country].filter(Boolean).join(", "), website: { url: address, label: address.replace(/^https?:\/\//, "") }, customFields: [] },
    summary: paragraphs(t.about.text),
    sections: {
      experience: jobs.reverse().map((j) => {
        const [company, ...where] = j.company.split(", ");
        const points = j.points.map((p) => `<li><p>${p.name ? (p.link ? `<a href="${escape(p.link)}"><strong>${escape(p.name)}</strong></a>` : `<strong>${escape(p.name)}</strong>`) + (lang === "fr" ? " : " : ": ") : ""}${escape(p.text)}</p></li>`).join("");
        return item("experience", { company, position: j.role, location: where.join(", "), period: j.period, description: points ? `<ul>${points}</ul>` : "" });
      }),
      education: old.length ? old.map((e) => item("education", { school: e.school, degree: e.degree, period: e.period }))
        : t.journey.items.filter((i) => !i.jobs.length && DEGREE.test(i.title)).reverse().map((i) => item("education", { degree: i.title, period: i.year, description: paragraphs(i.text) })),
      projects: t.work.projects.map((p) => item("projects", { name: p.title, website: link(p.link), description: paragraphs(p.description) + (p.tech.length ? `<p><em>${escape(p.tech.join(", "))}</em></p>` : ""), featured: p.featured })),
      skills: t.stack.groups.map((g) => item("skills", { name: g.title, keywords: g.items.map((i) => i.name) })),
      languages: t.stack.languages.map((l) => item("languages", { language: l.name, fluency: l.level })),
      profiles: t.socials.map((s) => item("profiles", { network: s.name, username: s.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""), website: link(s.url), icon: { GitHub: "github-logo", LinkedIn: "linkedin-logo", Facebook: "facebook-logo", Instagram: "instagram-logo", X: "x-logo" }[s.name] ?? "globe" })),
      volunteer: t.community.items.map((c) => item("volunteer", { organization: c.name, location: c.role, period: c.period, description: paragraphs(c.text) })),
      publications: t.posts.items.map((p) => item("publications", { title: p.title, publisher: "LinkedIn", date: p.date, website: link(p.link), description: paragraphs(p.excerpt) })),
    },
  };
}

export function emptyResume(E, lang) {
  const data = structuredClone(E.defaultResumeData);
  data.metadata.page.locale = LOCALES[lang];
  data.metadata.stylesheet = { mode: "semantic", source: { languageVersion: 1, text: "" } };
  return data;
}

/** Un CV prêt à relire : les projets mis en avant, sans les publications. */
export function resumeFrom(E, content, lang, address) {
  const data = emptyResume(E, lang), found = fromPortfolio(content, lang, address);
  Object.assign(data, { basics: found.basics });
  data.summary.content = found.summary;
  for (const [key, items] of Object.entries(found.sections)) {
    if (key === "publications") continue;
    data.sections[key].items = items.filter((i) => i.featured !== false).map(({ featured, ...rest }) => rest);
  }
  Object.assign(data.metadata.design.colors, { primary: rgba(content.theme.accent) });
  return E.parseResumeData(data);
}

export function letterFrom(E, content, lang, address, body = "") {
  const data = emptyResume(E, lang), letter = newSection("cover-letter");
  data.basics = fromPortfolio(content, lang, address).basics;
  letter.items = [{ ...newItem("cover-letter"), content: body }];
  letter.showHeading = false;
  data.customSections = [letter];
  for (const page of data.metadata.layout.pages) Object.assign(page, { main: [], sidebar: [], fullWidth: true });
  place(data, letter.id, 0, "main");
  return E.parseResumeData(data);
}

export const rgba = (hex) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")}, 1)`;
export const hex = (colour) => "#" + (colour.match(/\d+/g) ?? [0, 0, 0]).slice(0, 3).map((n) => Number(n).toString(16).padStart(2, "0")).join("");
export const sameEntry = (type, a, b) => titleOf(type, a)[0].toLowerCase() === titleOf(type, b)[0].toLowerCase();
