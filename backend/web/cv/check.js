import { h } from "../dom.js";
import { group, head } from "./parts.js";

const SAYS = {
  MISSING_NAME: ["Le nom manque", "Sans nom, un logiciel de tri ne peut pas classer votre candidature."],
  MISSING_EMAIL: ["L'email manque", "C'est le premier moyen de vous répondre."],
  MALFORMED_EMAIL: ["L'email semble mal écrit", "Vérifiez l'adresse."],
  MISSING_PHONE: ["Le téléphone manque", "Beaucoup de recruteurs appellent d'abord."],
  MISSING_LOCATION: ["Le lieu manque", "La ville et le pays suffisent."],
  MALFORMED_URL: ["Un lien semble mal écrit", "Il doit commencer par https://."],
  PICTURE_PRESENT: ["Il y a une photo", "Les logiciels de tri l'ignorent, et certains pays préfèrent un CV sans photo."],
  EMPTY_PERIOD: ["Une période manque", "Les logiciels de tri calculent votre expérience à partir des dates."],
  UNPARSEABLE_PERIOD: ["Une période ne se lit pas", "Choisissez les mois et les années plutôt qu'un texte libre."],
  UNPARSEABLE_DATE: ["Une date ne se lit pas", "Choisissez le mois et l'année plutôt qu'un texte libre."],
  REVERSED_PERIOD: ["Une période finit avant de commencer", "Vérifiez les deux dates."],
  FUTURE_DATED_PERIOD: ["Une période est dans le futur", "Vérifiez la date, ou cochez « Fin prévue »."],
  SECTION_MISSING_FROM_LAYOUT: ["Une partie remplie n'est sur aucune page", "Ajoutez-la depuis « Contenu », « Ajouter une partie »."],
  NO_VISIBLE_EXPERIENCE: ["Aucune expérience visible", "Ajoutez au moins un poste, un stage ou une mission."],
  MISSING_EXPERIENCE_DESCRIPTION: ["Un poste n'a pas de description", "Deux ou trois résultats concrets suffisent."],
  FRAGMENTED_ENTRY: ["Un élément semble coupé en deux", "Un élément sans titre suit un autre : réunissez-les."],
  NON_STANDARD_SECTION_TITLE: ["Un titre de partie est inhabituel", "Les logiciels de tri reconnaissent mieux les titres courants."],
  MULTI_COLUMN_PROSE_SECTION: ["Une partie rédigée est sur plusieurs colonnes", "Passez-la sur une colonne pour garder l'ordre de lecture."],
  PROSE_SECTION_IN_SIDEBAR: ["Une partie rédigée est dans la colonne latérale", "Placez-la dans la colonne principale."],
  TWO_COLUMN_LAYOUT: ["Le modèle a deux colonnes", "Certains logiciels de tri mélangent les colonnes. Un modèle à une colonne est plus sûr."],
  SMALL_BODY_FONT: ["Le texte est petit", "9 points au moins, 10 de préférence."],
  TIGHT_LINE_HEIGHT: ["L'interligne est serré", "Le texte devient fatigant à lire."],
  TIGHT_PAGE_MARGINS: ["Les marges sont étroites", "Une imprimante peut couper le texte."],
};
const LEVELS = { error: "À corriger", warning: "À améliorer", info: "À savoir" };

function place(b, pointer) {
  const [head, next, , index] = pointer.split("/").slice(1);
  if (head === "basics" || head === "picture") return ["Identité", () => b.go("basics")];
  if (head === "metadata") return ["Design", () => { b.mode = "design"; b.category = null; b.draw(true); }];
  const key = head === "summary" ? "summary" : head === "customSections" ? b.data.customSections[Number(next)]?.id : next;
  const item = index !== undefined ? (b.data.sections[key] ?? b.data.customSections[Number(next)])?.items[Number(index)] : null;
  const label = item && (item.company || item.school || item.name || item.title || item.organization);
  return [b.E.getResumeSectionTitle(b.data, key) + (label ? " · " + label : ""), () => b.go(key)];
}

export function check(b) {
  const report = b.E.lintResumeForAts(b.data), list = (items, ignored) => h("ul", { class: "cv-rows" }, items.map((f) => {
    const [title, why] = SAYS[f.code] ?? [f.code, ""], [where, go] = place(b, f.pointer);
    return h("li", { class: "cv-find" }, h("div", {}, h("b", {}, title), h("p", { class: "muted" }, why), h("button", { type: "button", class: "link", onclick: go }, where)),
      h("button", { type: "button", class: "btn small ghost", onclick: () => b.change((d) => {
        const now = d.metadata.check?.ignored ?? [];
        d.metadata.check = { ...d.metadata.check, ignored: ignored ? now.filter((k) => k !== f.key) : [...now, f.key] };
      }, { redraw: true }) }, ignored ? "Reprendre" : "Ignorer"));
  }));
  return [
    head("Vérifier"),
    h("div", { class: "cv-score" }, h("strong", {}, `${report.score} %`), h("p", { class: "muted" }, `${report.passedRules} points sur ${report.totalRules} sont bons pour les logiciels de tri des recruteurs.`)),
    b.pages > 2 ? h("p", { class: "cv-note" }, `Le document fait ${b.pages} pages. Une ou deux suffisent presque toujours.`) : null,
    b.lost.length ? h("p", { class: "cv-note" }, "La police ne sait pas écrire : " + b.lost.join(" ")) : null,
    Object.entries(LEVELS).map(([level, label]) => { const found = report.findings.filter((f) => f.severity === level); return found.length ? group(label, list(found, false)) : null; }),
    report.findings.length ? null : h("p", {}, "Rien à corriger."),
    report.ignored.length ? h("details", { class: "cv-fold" }, h("summary", {}, `Ignorés (${report.ignored.length})`), list(report.ignored, true)) : null,
  ];
}
