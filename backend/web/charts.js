import { h, number, svg } from "./dom.js";

// Les graphes des visites. Chaque valeur montrée au survol se lit aussi sans
// souris : dans le graphe, au clavier, ou dans le tableau des chiffres.
const day = (d, more = {}) => new Date(d + "T00:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "UTC", ...more });
const percent = (n, of) => `${Math.round((n / of) * 100)} %`;
const plural = (n, word) => `${number(n)} ${word}${n > 1 ? "s" : ""}`;

const tip = h("div", { class: "tip", hidden: true });
const hide = () => { tip.hidden = true; };
window.addEventListener("hashchange", hide);
window.addEventListener("scroll", hide, { passive: true });
function point(el, ...lines) {
  tip.replaceChildren(...lines);
  document.body.append(tip);
  tip.hidden = false;
  const at = el.getBoundingClientRect(), box = tip.getBoundingClientRect();
  tip.style.left = `${Math.max(8, Math.min(innerWidth - box.width - 8, at.left + at.width / 2 - box.width / 2))}px`;
  tip.style.top = `${at.top - box.height - 8 < 8 ? at.bottom + 8 : at.top - box.height - 8}px`;
}

const sized = (el, side, part) => { el.style[side] = `${part * 100}%`; return el; };

export function spark(values) {
  const max = Math.max(1, ...values);
  const line = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * 100},${28 - (v / max) * 26}`).join(" ");
  return svg("svg", { class: "spark", viewBox: "0 0 100 30", preserveAspectRatio: "none", "aria-hidden": "true" }, svg("polyline", { points: line }));
}

// Le haut de l'axe : un nombre rond, que quatre parts égales divisent juste.
function roof(max) {
  for (let unit = 1; ; unit *= 10) for (const step of [1, 2, 5]) if (step * unit * 4 >= max) return step * unit * 4;
}

/** Les visiteurs dans le temps, nouveaux et revenus empilés. */
export function columns({ series, unit }) {
  const top = roof(Math.max(1, ...series.map((d) => d.visitors)));
  const name = (d) => unit === "week" ? `Semaine du ${day(d.day)}` : day(d.day, { weekday: "long" });
  const plot = h("div", { class: "columns", tabindex: "0", role: "group", "aria-label": "Visiteurs, nouveaux et revenus. Les flèches gauche et droite parcourent le graphe." });
  const bars = series.map((d) => h("div", { class: "column" },
    d.returning ? sized(h("i", { class: "b" }), "height", d.returning / top) : null,
    d.visitors - d.returning ? sized(h("i", {}), "height", (d.visitors - d.returning) / top) : null));
  const said = h("p", { class: "hidden", "aria-live": "polite" });
  let current = -1;
  const show = (i) => {
    bars[current]?.classList.remove("on");
    current = i;
    if (i < 0) return hide();
    const d = series[i], fresh = d.visitors - d.returning;
    bars[i].classList.add("on");
    point(bars[i], h("span", {}, name(d)), h("div", { class: "key" }, h("b", {}, number(fresh)), fresh > 1 ? " nouveaux" : " nouveau"),
      h("div", { class: "key b" }, h("b", {}, number(d.returning)), d.returning > 1 ? " revenus" : " revenu"), h("div", {}, h("b", {}, number(d.visits)), d.visits > 1 ? " visites" : " visite"));
    said.textContent = tip.innerText;
  };
  bars.forEach((bar, i) => bar.addEventListener("pointerenter", () => show(i)));
  plot.addEventListener("pointerleave", () => show(-1));
  plot.addEventListener("blur", () => show(-1));
  plot.addEventListener("keydown", (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    show(current < 0 ? series.length - 1 : Math.max(0, Math.min(series.length - 1, current + step)));
  });
  plot.append(...[1, 0.75, 0.5, 0.25].map((part) => sized(h("div", { class: "grid-line" }, h("span", {}, number(top * part))), "bottom", part)), ...bars);
  const marks = Math.min(innerWidth < 640 ? 3 : 6, series.length);
  const ticks = h("div", { class: "ticks", "aria-hidden": "true" }, Array.from({ length: marks }, (_, i) => {
    const at = Math.round((i / (marks - 1)) * (series.length - 1));
    return sized(h("span", {}, day(series[at].day)), "left", i === 0 ? 0 : i === marks - 1 ? 1 : (at + 0.5) / series.length);
  }));
  return h("section", { class: "card wide" },
    h("div", { class: "row" }, h("h2", {}, unit === "week" ? "Visiteurs par semaine" : "Visiteurs par jour"),
      h("div", { class: "legend" }, h("span", {}, "Nouveaux"), h("span", { class: "b" }, "Revenus"))),
    plot, ticks, said,
    h("details", { class: "figures" }, h("summary", {}, "Voir les chiffres"), h("div", {}, h("table", {},
      h("thead", {}, h("tr", {}, [unit === "week" ? "Semaine du" : "Jour", "Nouveaux", "Revenus", "Visites", "CV", "WhatsApp", "Emails", "Projets ouverts"].map((x) => h("th", {}, x)))),
      h("tbody", {}, [...series].reverse().map((d) => h("tr", {}, [day(d.day, { year: "numeric" }), d.visitors - d.returning, d.returning, d.visits, d.cv, d.whatsapp, d.email, d.project]
        .map((x) => h("td", {}, typeof x === "number" ? number(x) : x)))))))));
}

const rail = (n, max, second) => h("div", { class: second ? "rail b" : "rail" }, n ? sized(h("i", {}), "width", n / max) : null);

/** Une liste de barres. Avec `of`, chacune dit aussi sa part du total. */
export function bars(title, list, { of, none, note }) {
  const max = Math.max(1, ...list.map(([, n]) => n));
  return h("section", { class: "card" }, h("h2", {}, title),
    list.some(([, n]) => n) ? h("ol", { class: "gauge" }, list.map(([name, n]) => h("li", {}, h("span", {}, name),
      h("b", {}, number(n), of ? h("small", {}, percent(n, of)) : null), rail(n, max)))) : h("p", { class: "muted" }, none),
    note ? h("p", { class: "note" }, note) : null);
}

/** Les projets : vus plus de trois secondes, et ouverts. */
export function pairs(title, looks, opens) {
  const names = [...new Set([...opens, ...looks].map((x) => x.name))];
  const of = (list, name) => list.find((x) => x.name === name)?.count ?? 0;
  const rows = names.map((name) => [name, of(looks, name), of(opens, name)]).sort((a, b) => b[1] + b[2] - a[1] - a[2]);
  const max = Math.max(1, ...rows.flatMap(([, a, b]) => [a, b]));
  return h("section", { class: "card wide" },
    h("div", { class: "row" }, h("h2", {}, title), h("div", { class: "legend" }, h("span", {}, "Regardés plus de 3 s"), h("span", { class: "b" }, "Ouverts"))),
    rows.length ? h("ol", { class: "gauge wide-rows" }, rows.map(([name, a, b]) => h("li", {}, h("span", {}, name), h("b", {}, `${number(a)} / ${number(b)}`), rail(a, max), rail(b, max, true))))
      : h("p", { class: "muted" }, "Aucun projet regardé sur la période."));
}

const WEEK = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
/** Les visites par jour de la semaine et par heure. */
export function heat(hours, zone) {
  const at = new Map(hours.map((x) => [`${x.weekday}-${x.hour}`, x.count]));
  const best = hours.reduce((a, x) => (x.count > (a?.count ?? 0) ? x : a), null);
  const cells = WEEK.flatMap((name, d) => [h("b", {}, name.slice(0, 3)), ...Array.from({ length: 24 }, (_, hour) => {
    const n = at.get(`${d + 1}-${hour}`) ?? 0;
    const cell = h("i", { "data-level": n ? Math.ceil((n / best.count) * 4) : 0 });
    cell.addEventListener("pointerenter", () => point(cell, h("b", {}, plural(n, "visite")), h("span", {}, `${name}, ${hour} h à ${hour + 1} h`)));
    return cell;
  })]);
  const grid = h("div", { class: "heat", role: "img", "aria-label": best ? `Visites par heure. Le plus : ${WEEK[best.weekday - 1]} à ${best.hour} h.` : "Aucune visite." },
    cells, h("b", {}), [0, 6, 12, 18].map((x) => h("span", { class: "hour" }, `${x} h`)));
  grid.addEventListener("pointerleave", hide);
  return h("section", { class: "card tall" }, h("h2", {}, "Quand viennent les visites"), grid,
    h("p", { class: "note" }, best ? `Le plus de visites : ${WEEK[best.weekday - 1]}, de ${best.hour} h à ${best.hour + 1} h. ` : "", `Heure de ${zone.split("/").pop().replaceAll("_", " ")}.`));
}
