import { bars, columns, heat, pairs, spark } from "./charts.js";
import { api, empty, h, number, pageHead } from "./dom.js";
import { frenchName } from "./languages.js";

let days = 30;
const PERIODS = [[7, "7 jours"], [30, "30 jours"], [90, "90 jours"], [365, "1 an"]];
export const KINDS = {
  view: "Visite", cv: "CV téléchargé", whatsapp: "WhatsApp ouvert", email: "Email copié",
  section: "Section lue", look: "Projet regardé", year: "Année du relief", theme: "Thème changé", language: "Langue changée",
  project: "Projet ouvert", social: "Réseau ouvert", post: "Publication ouverte",
};
const PLACES = { hero: "En haut de page", contact: "En bas de page", menu: "Dans le menu", print: "Imprimé avec Ctrl+P", dark: "Sombre", light: "Clair" };
const PARTS = {
  about: "Présentation", projects: "Projets", strengths: "Points forts", numbers: "Chiffres", craft: "L'IA et moi", journey: "Parcours", stack: "Outils",
  community: "Communautés", posts: "Publications", contact: "Contact",
};
export const about = (r) => r.kind === "section" ? PARTS[r.target] ?? r.target : r.kind === "language" ? frenchName(r.target) : PLACES[r.target] ?? r.target;
export const language = frenchName;
export const moment = (at) => new Date(at).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const country = (code) => {
  if (!code) return "Pays inconnu";
  try { return new Intl.DisplayNames(["fr"], { type: "region" }).of(code); } catch { return code; }
};
const ORDER = ["about", "projects", "strengths", "craft", "journey", "stack", "community", "posts", "contact"];
const DURATIONS = [["10", "Moins de 10 s"], ["30", "10 à 30 s"], ["60", "30 s à 1 min"], ["180", "1 à 3 min"], ["600", "3 à 10 min"], ["more", "Plus de 10 min"]];
const length = (s) => s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ""}`;
const count = (list, name) => list.find((x) => x.name === name)?.count ?? 0;

function tile(label, key, { now, before, series }, show = number) {
  const a = now[key] ?? 0, b = before[key] ?? 0, gap = a - b;
  const trend = !b ? "" : !gap ? "Stable" : `${gap > 0 ? "+" : "−"}${show(Math.abs(gap))}`;
  return h("div", { class: "tile" }, h("span", {}, label), h("strong", { class: key === "seconds" ? "time" : null }, show(a)),
    h("small", { class: b && gap ? (gap > 0 ? "trend up" : "trend down") : "trend", title: `${show(b)} sur la période précédente` }, trend),
    series.some((d) => d[key]) ? spark(series.map((d) => d[key])) : null);
}

const SHORT = 8;
function latest(list) {
  const rows = list.map((r, i) => h("tr", { hidden: i >= SHORT },
    h("td", {}, moment(r.at)),
    h("td", {}, h("a", { href: "#visiteurs/" + r.visitor }, `${r.visitorName || "Visiteur " + r.visitor}, visite ${r.number}`)),
    h("td", {}, KINDS[r.kind] ?? r.kind), h("td", {}, r.kind === "view" ? language(r.lang) : about(r)),
    h("td", {}, country(r.country)), h("td", {}, r.referrer || "Accès direct"), h("td", {}, `${r.device}, ${r.browser}`)));
  const more = h("button", { type: "button", class: "btn small", onclick: () => { rows.forEach((row) => { row.hidden = false; }); more.remove(); } }, "Voir plus d'actions");
  return h("section", { class: "card wide" }, h("h2", {}, "Dernières actions"),
    list.length ? [h("div", { class: "scroll" }, h("table", {},
      h("thead", {}, h("tr", {}, ["Quand", "Visiteur", "Action", "Sur quoi", "Pays", "Venu de", "Appareil"].map((x) => h("th", {}, x)))),
      h("tbody", {}, rows))), list.length > SHORT ? h("div", { class: "after" }, more) : null] : empty("Les visites apparaîtront ici."));
}

export async function stats({ reload }) {
  const data = await api("stats?days=" + days);
  const { totals: t, top } = data;
  const all = { now: t, before: data.previous, series: data.series };
  const none = "Aucune visite sur la période.";
  const named = (list, name = (x) => x) => list.map((x) => [name(x.name), x.count]);
  return [
    pageHead("Visites", "Comparé à la période précédente de même durée.",
      h("div", { class: "seg", role: "group", "aria-label": "Période" }, PERIODS.map(([n, label]) =>
        h("button", { type: "button", "aria-pressed": String(n === days), onclick: () => { days = n; reload(); } }, label)))),
    h("div", { class: "tiles stats" },
      tile("Visiteurs", "visitors", all), tile("Visites", "visits", all), tile("Visiteurs revenus", "returning", all), tile("Temps médian par visite", "seconds", all, length),
      tile("CV téléchargés", "cv", all), tile("WhatsApp ouverts", "whatsapp", all), tile("Emails copiés", "email", all), tile("Projets ouverts", "project", all)),
    columns(data),
    h("div", { class: "cards two" },
      bars("Jusqu'où vont les visites", [["Visites", t.visits ?? 0], ["Ont lu une partie du site", count(top.steps, "read")], ["Ont regardé un projet", count(top.steps, "look")],
        ["Ont ouvert un projet", count(top.steps, "open")], ["CV, WhatsApp ou email", count(top.steps, "contact")]], { of: t.visits, none }),
      bars("Temps passé", DURATIONS.map(([key, label]) => [label, count(top.durations, key)]), { of: top.durations.reduce((a, x) => a + x.count, 0), none, note: "Sans les passages de 0 s." }),
      heat(data.hours, data.zone),
      bars("Parties lues", ORDER.map((key) => [PARTS[key], count(top.sections, key)]), { of: t.visits, none, note: "Part des visites, dans l'ordre de la page." })),
    pairs("Projets regardés et ouverts", top.looks, top.projects),
    h("div", { class: "cards" },
      bars("D'où viennent les visiteurs", named(top.referrers), { of: t.visitors, none }),
      bars("Pays", named(top.countries, country), { of: t.visitors, none }),
      bars("Appareils", named(top.devices), { of: t.visitors, none }),
      bars("Navigateurs", named(top.browsers), { of: t.visitors, none }),
      bars("Langue de lecture", named(top.languages, language), { of: t.visitors, none }),
      bars("Réseaux et publications", named(top.socials), { none: "Aucun lien ouvert sur la période." })),
    latest(data.recent),
    h("p", { class: "muted" }, "Aucune adresse IP gardée. Un visiteur est reconnu par un identifiant au hasard dans son navigateur, qu'il peut refuser en bas du site ; tout est effacé treize mois après sa dernière visite. Les robots sont écartés."),
  ];
}
