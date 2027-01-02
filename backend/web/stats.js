import { api, empty, h, number, pageHead, svg } from "./dom.js";

let days = 30;
const PERIODS = [[7, "7 jours"], [30, "30 jours"], [90, "90 jours"], [365, "1 an"]];
export const KINDS = {
  view: "Visite", cv: "CV téléchargé", whatsapp: "WhatsApp ouvert", email: "Email copié",
  section: "Section lue", look: "Projet regardé", year: "Année du relief", theme: "Thème changé", language: "Langue changée",
  project: "Projet ouvert", social: "Réseau ouvert", post: "Publication ouverte",
};
const PLACES = { hero: "En haut de page", contact: "En bas de page", menu: "Dans le menu", print: "Imprimé avec Ctrl+P", dark: "Sombre", light: "Clair", fr: "Français", en: "Anglais" };
const PARTS = {
  about: "Présentation", projects: "Projets", strengths: "Points forts", numbers: "Chiffres", craft: "L'IA et moi", journey: "Parcours", stack: "Outils",
  community: "Communautés", posts: "Publications", contact: "Contact",
};
export const about = (r) => (r.kind === "section" ? PARTS[r.target] : PLACES[r.target]) ?? r.target;
export const language = (l) => ({ fr: "Français", en: "Anglais" })[l] ?? l;
export const moment = (at) => new Date(at).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const country = (code) => {
  if (!code) return "Pays inconnu";
  try { return new Intl.DisplayNames(["fr"], { type: "region" }).of(code); } catch { return code; }
};
const shortDay = (d) => new Date(d + "T00:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });

function tile(label, now = 0, before = 0) {
  const gap = now - before;
  const trend = before === 0 ? "" : gap === 0 ? "Stable" : `${gap > 0 ? "+" : "−"}${number(Math.abs(gap))}`;
  return h("div", { class: "tile" }, h("span", {}, label), h("strong", {}, number(now)),
    h("small", { class: before && gap ? (gap > 0 ? "trend up" : "trend down") : "trend", title: `${number(before)} sur la période précédente` }, trend));
}

function chart(series) {
  const W = 1000, H = 240, max = Math.max(4, ...series.map((d) => d.visitors));
  const slot = W / series.length, bar = Math.max(1, Math.min(28, slot * 0.72));
  const readout = h("p", { class: "readout" });
  const total = () => { readout.textContent = `${number(series.reduce((a, d) => a + d.visitors, 0))} visiteurs sur la période`; };
  total();
  const plot = svg("svg", { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "none", role: "img", "aria-label": "Visiteurs par jour" });
  series.forEach((d, i) => {
    const size = (d.visitors / max) * (H - 8);
    const g = svg("g", { class: "day" },
      svg("rect", { class: "hit", x: i * slot, y: 0, width: slot, height: H }),
      svg("rect", { class: "bar", x: i * slot + (slot - bar) / 2, y: H - size, width: bar, height: size }));
    g.addEventListener("pointerenter", () => { readout.textContent = `${shortDay(d.day)} : ${number(d.visitors)} visiteurs, ${number(d.views)} pages vues`; });
    plot.append(g);
  });
  plot.addEventListener("pointerleave", total);
  return h("section", { class: "card wide" },
    h("div", { class: "row" }, h("h2", {}, "Visiteurs par jour"), readout),
    h("div", { class: "plot" }, h("span", { class: "max" }, number(max)), plot),
    h("div", { class: "axis" }, h("span", {}, shortDay(series[0].day)), h("span", {}, shortDay(series[Math.floor(series.length / 2)].day)), h("span", {}, shortDay(series.at(-1).day))));
}

function ranking(title, list, none, name = (x) => x) {
  const max = Math.max(1, ...list.map((x) => x.count));
  return h("section", { class: "card" }, h("h2", {}, title),
    list.length ? h("ol", { class: "rank" }, list.map((x) => {
      const fill = h("i", {});
      fill.style.width = `${(x.count / max) * 100}%`;
      return h("li", {}, fill, h("span", {}, name(x.name)), h("b", {}, number(x.count)));
    })) : h("p", { class: "muted" }, none));
}

export async function stats({ reload }) {
  const data = await api("stats?days=" + days);
  const { totals: t, previous: p, top } = data;
  return [
    pageHead("Visites", "Comparé à la période précédente de même durée.",
      h("div", { class: "seg", role: "group", "aria-label": "Période" }, PERIODS.map(([n, label]) =>
        h("button", { type: "button", "aria-pressed": String(n === days), onclick: () => { days = n; reload(); } }, label)))),
    h("div", { class: "tiles" },
      tile("Visiteurs", t.visitors, p.visitors), tile("Visites", t.visits, p.visits), tile("Visiteurs revenus", t.returning, p.returning), tile("CV téléchargés", t.cv, p.cv),
      tile("WhatsApp ouverts", t.whatsapp, p.whatsapp), tile("Emails copiés", t.email, p.email),
      tile("Projets ouverts", t.project, p.project)),
    chart(data.series),
    h("div", { class: "cards" },
      ranking("D'où viennent les visiteurs", top.referrers, "Aucune visite sur la période."),
      ranking("Pays", top.countries, "Aucune visite sur la période.", country),
      ranking("Projets les plus ouverts", top.projects, "Aucun projet ouvert sur la période."),
      ranking("Appareils", top.devices, "Aucune visite sur la période."),
      ranking("Navigateurs", top.browsers, "Aucune visite sur la période."),
      ranking("Langue de lecture", top.languages, "Aucune visite sur la période.", language),
      ranking("Réseaux et publications", top.socials, "Aucun lien ouvert sur la période.")),
    h("section", { class: "card wide" }, h("h2", {}, "Dernières actions"),
      data.recent.length ? h("div", { class: "scroll" }, h("table", {},
        h("thead", {}, h("tr", {}, ["Quand", "Visiteur", "Action", "Sur quoi", "Pays", "Venu de", "Appareil"].map((x) => h("th", {}, x)))),
        h("tbody", {}, data.recent.map((r) => h("tr", {},
          h("td", {}, moment(r.at)),
          h("td", {}, h("a", { href: "#visiteurs/" + r.visitor }, `${r.visitorName || "Visiteur " + r.visitor}, visite ${r.number}`)),
          h("td", {}, KINDS[r.kind] ?? r.kind), h("td", {}, r.kind === "view" ? language(r.lang) : about(r)),
          h("td", {}, country(r.country)), h("td", {}, r.referrer || "Accès direct"), h("td", {}, `${r.device}, ${r.browser}`))))))
        : empty("Les visites apparaîtront ici.")),
    h("p", { class: "muted" }, "Aucune adresse IP gardée. Un visiteur est reconnu par un identifiant au hasard dans son navigateur, qu'il peut refuser en bas du site ; tout est effacé treize mois après sa dernière visite. Les robots sont écartés."),
  ];
}
