// Les parties d'un CV, leurs champs et leurs noms. Le format est celui de
// Reactive Resume : un fichier JSON passe d'un outil à l'autre.
export const id = () => crypto.randomUUID();
const site = () => ({ url: "", label: "", inlineLink: false });
const dates = () => ({ start: null, end: null, present: false });

const COMMON = { website: ["Lien", "link"], description: ["Description", "rich"], location: ["Lieu"] };
export const TYPES = {
  summary: { name: "Résumé", one: "un texte", fields: { content: ["Texte", "rich"] } },
  experience: { name: "Expérience", one: "un poste", fields: { company: ["Entreprise"], position: ["Poste"], location: ["Lieu"], dates: ["Dates", "range"], website: COMMON.website, companyDescription: ["L'entreprise, en une ligne"], description: COMMON.description, roles: ["Autres postes dans cette entreprise", "roles"] } },
  education: { name: "Formation", one: "une formation", fields: { school: ["École"], degree: ["Diplôme"], area: ["Domaine"], grade: ["Mention ou note"], location: ["Lieu"], dates: ["Dates", "range"], website: COMMON.website, description: COMMON.description } },
  projects: { name: "Projets", one: "un projet", fields: { name: ["Nom"], dates: ["Dates", "range"], website: COMMON.website, description: COMMON.description } },
  skills: { name: "Compétences", one: "une compétence", fields: { name: ["Nom"], keywords: ["Mots-clés", "words"], proficiency: ["Niveau, en mots"], level: ["Niveau", "level"], icon: ["Icône", "icon"] } },
  languages: { name: "Langues", one: "une langue", fields: { language: ["Langue"], fluency: ["Aisance"], level: ["Niveau", "level"] } },
  profiles: { name: "Profils", one: "un profil", fields: { network: ["Réseau"], username: ["Nom affiché"], website: COMMON.website, icon: ["Icône", "icon"] } },
  certifications: { name: "Certifications", one: "une certification", fields: { title: ["Titre"], issuer: ["Délivrée par"], dates: ["Date", "single"], website: COMMON.website, description: COMMON.description } },
  awards: { name: "Distinctions", one: "une distinction", fields: { title: ["Titre"], awarder: ["Décernée par"], dates: ["Date", "single"], website: COMMON.website, description: COMMON.description } },
  publications: { name: "Publications", one: "une publication", fields: { title: ["Titre"], publisher: ["Éditeur"], dates: ["Date", "single"], website: COMMON.website, description: COMMON.description } },
  volunteer: { name: "Engagements", one: "un engagement", fields: { organization: ["Organisation"], location: ["Rôle ou lieu"], dates: ["Dates", "range"], website: COMMON.website, description: COMMON.description } },
  interests: { name: "Centres d'intérêt", one: "un intérêt", fields: { name: ["Nom"], keywords: ["Mots-clés", "words"], icon: ["Icône", "icon"] } },
  references: { name: "Références", one: "une référence", fields: { name: ["Nom"], position: ["Poste"], phone: ["Téléphone"], website: COMMON.website, description: COMMON.description } },
  "cover-letter": { name: "Lettre de motivation", one: "une lettre", fields: { recipient: ["Destinataire", "rich"], content: ["Lettre", "rich"] } },
};
export const ICONS = { summary: "article", profiles: "messenger-logo", experience: "briefcase", education: "graduation-cap", projects: "code-simple", skills: "compass-tool", languages: "translate", interests: "football", awards: "trophy", certifications: "certificate", publications: "books", volunteer: "hand-heart", references: "phone", "cover-letter": "envelope-simple" };

const START = { link: site, range: dates, single: dates, words: () => [], roles: () => [], level: () => 0 };
export const newItem = (type) => ({ id: id(), hidden: false, ...(["skills", "profiles", "interests"].includes(type) ? { iconColor: "" } : {}),
  ...Object.fromEntries(Object.entries(TYPES[type].fields).map(([key, [, kind]]) => [key, START[kind]?.() ?? ""])),
  ...("dates" in TYPES[type].fields ? { [TYPES[type].fields.dates[1] === "single" ? "date" : "period"]: "" } : {}) });
export const newSection = (type) => ({ id: id(), type, title: "", icon: ICONS[type], columns: 1, hidden: false, showHeading: true, keepTogether: false, startOnNewPage: false, items: [], ...(type === "skills" ? { keywordLayout: "inline" } : {}) });

/** Une partie par son identifiant : le résumé, une partie d'origine ou une partie ajoutée. */
export const sectionOf = (data, key) => key === "summary" ? data.summary : data.sections[key] ?? data.customSections.find((s) => s.id === key);
export const typeOf = (data, key) => key === "summary" ? "summary" : data.sections[key] ? key : sectionOf(data, key)?.type;
export const filled = (data, key) => {
  const s = sectionOf(data, key);
  return !!s && (key === "summary" ? plain(s.content) !== "" : s.items.length > 0 || !data.sections[key]);
};
export const plain = (html) => new DOMParser().parseFromString(html ?? "", "text/html").body.textContent.trim();

export const period = (item) => {
  const d = item.dates;
  if (!d) return item.period || item.date || "";
  const say = (x) => x ? x.split("-").reverse().join("/") : "";
  return d.raw || [say(d.start), d.present ? "aujourd'hui" : say(d.end)].filter(Boolean).join(" – ");
};
export const titleOf = (type, item) => {
  const [first, second] = Object.keys(TYPES[type].fields);
  const value = (key) => TYPES[type].fields[key]?.[1] === "rich" ? plain(item[key]).slice(0, 90) : typeof item[key] === "string" ? item[key] : "";
  return [value(first) || value(second) || "Sans titre", [value(first) ? value(second) : "", period(item)].filter(Boolean).join(" · ")];
};

/** Enlève une partie de toutes les pages, puis la pose à sa place. */
export function place(data, key, page, column, index = Infinity) {
  for (const p of data.metadata.layout.pages) for (const c of ["main", "sidebar"]) p[c] = p[c].filter((x) => x !== key);
  if (page !== null) data.metadata.layout.pages[page][column].splice(index, 0, key);
}

export const LOCALES = { en: "en-US", zh: "zh-CN", hi: "hi-IN", es: "es-ES", fr: "fr-FR", ar: "ar-SA", bn: "bn-BD", pt: "pt-PT", ru: "ru-RU", ur: "en-US", id: "id-ID", de: "de-DE", ja: "ja-JP", tr: "tr-TR", ko: "ko-KR", vi: "vi-VN", it: "it-IT", pl: "pl-PL" };
export const escape = (text) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export const paragraphs = (text) => text.split(/\n+/).filter(Boolean).map((p) => `<p>${escape(p)}</p>`).join("");
