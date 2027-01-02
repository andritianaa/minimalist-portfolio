import { h, toast } from "../dom.js";
import { icon } from "../icons.js";
import { pageCanvas } from "./builder.js";
import { filled, place, sectionOf } from "./model.js";
import { amount, crumb, field, group, head, grip, pick, sortable, tiles, toggle, tool } from "./parts.js";
import { hex, rgba } from "./portfolio.js";
import { iconButton } from "./write.js";

const PAIRS = [["EB Garamond", "EB Garamond"], ["Tinos", "Tinos"], ["Source Serif 4", "Source Sans 3"], ["Carlito", "Carlito"], ["Lato", "Lato"]];
const DENSITIES = [["compact", "Serré", 1.35, 4], ["normal", "Normal", 1.5, 6], ["roomy", "Aéré", 1.65, 8]];
const MARGINS = [["narrow", "Étroites", 10, 8], ["normal", "Normales", 14, 12], ["wide", "Larges", 19, 16]];
const ACCENTS = ["#3E6B4F", "#2F5A8A", "#1F6E73", "#6B3E6E", "#A0442A", "#8A2C3F", "#7A5A12", "#3B3F45"];
const SAMPLE = { short: "mars 2022", long: "mars 2022, mois entier", numeric: "03/2022", compact: "03/22", iso: "2022-03" };
const CATEGORIES = {
  template: ["Modèle", templates], layout: ["Pages et colonnes", layout], entries: ["Éléments", entries], typography: ["Typographie", typography], colour: ["Couleurs", colours], page: ["Page", page], css: ["CSS", css],
};

export function design(b) {
  if (b.category) return [crumb("Design", () => { b.stopThumbs(); b.category = null; b.draw(true); }), CATEGORIES[b.category][1](b)];
  const m = b.data.metadata, set = setter(b);
  const density = DENSITIES.find(([, , line, gap]) => m.typography.body.lineHeight === line && m.page.gapY === gap)?.[0];
  const margin = MARGINS.find(([, , x, y]) => m.page.marginX === x && m.page.marginY === y && m.page.marginTop === undefined)?.[0];
  const detail = { template: name(m.template), layout: `${m.layout.pages.length} page${m.layout.pages.length > 1 ? "s" : ""}`, typography: m.typography.body.fontFamily, page: { a4: "A4", letter: "Lettre US", "free-form": "Libre" }[m.page.format], css: m.stylesheet?.source.text.trim() ? "Personnalisé" : "" };
  return [
    head("Design"),
    group("Interligne", tiles("Interligne", density, DENSITIES.map(([k, l]) => [k, l]), (k) => set((x) => fit(x, k)))),
    group("Marges", tiles("Marges", margin, MARGINS.map(([k, l]) => [k, l]), (k) => set((x) => margins(b, x, k)))),
    group("Taille du texte", tiles("Taille du texte", m.typography.body.fontSize, [9, 9.5, 10, 10.5, 11, 12].map((n) => [n, String(n).replace(".", ",")]), (n) => set((x) => { x.typography.body.fontSize = n; }))),
    group("Couleur", swatches(b)),
    h("button", { type: "button", class: "btn", onclick: (e) => onePage(b, e.currentTarget) }, "Faire tenir sur une page"),
    h("ul", { class: "cv-rows" }, Object.entries(CATEGORIES).map(([key, [label]]) => h("li", {}, h("button", { type: "button", class: "cv-open", onclick: () => { b.category = key; b.draw(true); } }, h("b", {}, label), detail[key] ? h("small", {}, detail[key]) : null)))),
    h("button", { type: "button", class: "btn small ghost", onclick: () => {
      const d = structuredClone(b.E.defaultResumeData.metadata);
      b.change(() => Object.assign(m, { template: d.template, design: d.design, typography: d.typography, page: { ...d.page, locale: m.page.locale, format: m.page.format }, stylesheet: { mode: "semantic", source: { languageVersion: 1, text: "" } }, styleRules: [] }), { redraw: true });
      toast("Design remis à zéro. Ctrl+Z le ramène.");
    } }, "Remettre le design à zéro"),
  ];
}

const setter = (b) => (act, as = "") => b.change((d) => act(d.metadata), { as, redraw: !as });
const name = (key) => key[0].toUpperCase() + key.slice(1);
const fit = (m, key) => { const [, , line, gap] = DENSITIES.find(([k]) => k === key); m.typography.body.lineHeight = line; m.page.gapY = gap; };
const margins = (b, m, key) => { const [, , x, y] = MARGINS.find(([k]) => k === key); b.E.setPageMargins(m.page, { top: y, bottom: y, left: x, right: x }); };

/** Resserre par étapes, et s'arrête à la première qui tient. */
async function onePage(b, button) {
  button.disabled = true;
  const before = structuredClone(b.data.metadata);
  const steps = [(m) => fit(m, "normal"), (m) => margins(b, m, "normal"), (m) => fit(m, "compact"), (m) => margins(b, m, "narrow"), ...[10, 9.5, 9].map((n) => (m) => { m.typography.body.fontSize = Math.min(m.typography.body.fontSize, n); })];
  for (const step of steps) {
    if (b.pages <= 1) break;
    const was = JSON.stringify(b.data);
    b.change((d) => step(d.metadata), { as: "fit" });
    if (JSON.stringify(b.data) !== was) await b.rendered();
  }
  if (b.pages > 1) { b.change((d) => { d.metadata = before; }, { as: "fit" }); toast("Il y a trop de texte pour une page lisible. Cachez quelques éléments."); } else toast("Le CV tient sur une page.");
  b.draw();
}

function swatches(b) {
  const { colors } = b.data.metadata.design, now = hex(colors.primary).toLowerCase(), set = setter(b);
  return h("div", { class: "cv-swatches" }, ACCENTS.map((c) => { const el = h("button", { type: "button", "aria-label": c, title: c, "aria-pressed": String(c.toLowerCase() === now), onclick: () => set((m) => { m.design.colors.primary = rgba(c); }) }); el.style.background = c; return el; }),
    h("input", { type: "color", value: now, "aria-label": "Autre couleur", title: "Autre couleur", oninput: (e) => set((m) => { m.design.colors.primary = rgba(e.target.value); }, "primary") }));
}

// --- Modèles : chacun est dessiné avec le vrai contenu du CV
const filters = { all: ["Tous", () => true], one: ["Une colonne", (t) => t.columns === 1], two: ["Deux colonnes", (t) => t.columns === 2], safe: ["Lus par les logiciels de tri", (t) => t.atsSafe] };
let filter = "all";
function templates(b) {
  const { E } = b, grid = h("div", { class: "cv-templates" });
  const draw = () => {
    b.stopThumbs();
    grid.replaceChildren(...Object.entries(E.templateLayouts).filter(([, t]) => filters[filter][1](t)).map(([key, t]) => {
      const spot = h("span", { class: "cv-thumb" });
      b.print({ data: b.data, template: key, preview: true }, 9).then(async ({ pdf }) => {
        const file = await E.getDocument({ data: pdf, isEvalSupported: false }).promise;
        spot.replaceChildren(await pageCanvas(file, 1, 210));
        file.loadingTask.destroy();
      }).catch((e) => { if (e.message !== "remplacé") spot.textContent = "Aperçu indisponible"; });
      return h("button", { type: "button", "aria-pressed": String(b.data.metadata.template === key), onclick: (e) => {
        b.change((d) => { d.metadata.template = key; });
        for (const x of grid.children) x.setAttribute("aria-pressed", String(x === e.currentTarget));
      } }, spot, h("b", {}, name(key)), h("small", {}, `${t.columns === 1 ? "Une colonne" : "Deux colonnes"}${t.atsSafe ? ", lu par les logiciels de tri" : ""}`));
    }));
  };
  const bar = h("div", { class: "chips" }, Object.entries(filters).map(([key, [label]]) => h("button", { type: "button", class: "btn small", "data-key": key, "aria-pressed": String(key === filter), onclick: () => { filter = key; for (const x of bar.children) x.setAttribute("aria-pressed", String(x.dataset.key === key)); draw(); } }, label)));
  draw();
  return [head("Modèle"), bar, grid];
}

function layout(b) {
  const { data, E } = b, { layout: l } = data.metadata, two = E.templateLayouts[data.metadata.template].columns === 2, set = setter(b);
  return [
    head("Pages et colonnes"),
    h("p", { class: "muted" }, "Glissez une partie d'une colonne ou d'une page à l'autre."),
    l.pages.map((p, n) => group(`Page ${n + 1}`,
      l.pages.length > 1 ? h("button", { type: "button", class: "btn small ghost", onclick: () => set((m) => { const [gone] = m.layout.pages.splice(n, 1), to = m.layout.pages[Math.max(0, n - 1)]; to.main.push(...gone.main); to.sidebar.push(...gone.sidebar); }) }, icon("trash-2"), "Retirer la page") : null,
      two ? toggle("Pleine largeur", p.fullWidth, (on) => set((m) => { m.layout.pages[n].fullWidth = on; if (on) { m.layout.pages[n].main.push(...m.layout.pages[n].sidebar); m.layout.pages[n].sidebar = []; } })) : null,
      h("div", { class: p.fullWidth ? "cv-columns one" : "cv-columns" }, (p.fullWidth ? ["main"] : ["main", "sidebar"]).map((column) => {
        const ul = h("ul", { class: "cv-rows small" }, h("li", { class: "cv-label" }, column === "main" ? "Principale" : "Latérale"), p[column].filter((k) => sectionOf(data, k)).map((key) => {
          const li = h("li", { "data-key": key, class: filled(data, key) && !sectionOf(data, key).hidden ? null : "off" }, grip(() => li), h("span", { class: "cv-open" }, E.getResumeSectionTitle(data, key)),
            p.fullWidth ? null : tool(column === "main" ? "arrow-right" : "arrow-left", "Changer de colonne", () => b.change(() => place(data, key, n, column === "main" ? "sidebar" : "main"), { redraw: true })));
          return li;
        }));
        sortable(ul, "column", (key, at) => b.change(() => {
          const next = p[column].filter((k) => k !== key && sectionOf(data, k))[at];
          place(data, key, null);
          place(data, key, n, column, next ? p[column].indexOf(next) : Infinity);
        }, { redraw: true }));
        return ul;
      })))),
    h("button", { type: "button", class: "btn small", onclick: () => set((m) => m.layout.pages.push({ fullWidth: false, main: [], sidebar: [] })) }, icon("plus"), "Ajouter une page"),
    two ? h("div", { class: "fields" }, field("Largeur latérale (%)", amount(l.sidebarWidth, (n) => set((m) => { m.layout.sidebarWidth = n; }, "side"), { min: 10, max: 50 })),
      field("Côté", pick(l.sidebarSide ?? E.templateLayouts[data.metadata.template].sidebarSide, [["left", "À gauche"], ["right", "À droite"]], (v) => set((m) => { m.layout.sidebarSide = v; })))) : null,
  ];
}

function entries(b) {
  const set = setter(b), { level } = b.data.metadata.design, entry = b.E.entryHeaderOf(b.data.metadata.design);
  const put = (key) => (v) => set((m) => { m.design.entry = { ...b.E.entryHeaderOf(m.design), [key]: v }; });
  return [
    head("Éléments"),
    group("Disposition", tiles("Disposition", entry.layout, [["stacked", "Sur deux lignes"], ["inline", "Sur une ligne"], ["compact", "Compacte"], ["date-column", "Dates à gauche"], ["eyebrow", "Petite ligne au-dessus"]], put("layout"))),
    group("En premier", tiles("En premier", entry.lead, [["organization", "L'entreprise"], ["role", "Le poste"]], put("lead"))),
    group("Décor", tiles("Décor", entry.accent, [["none", "Aucun"], ["rule", "Trait dessous"], ["bar", "Barre à côté"], ["band", "Fond teinté"]], put("accent"))),
    group("Niveaux", h("div", { class: "fields" }, field("Forme", pick(level.type, [["hidden", "Ne pas afficher"], ["circle", "Ronds"], ["square", "Carrés"], ["rectangle", "Rectangles"], ["rectangle-full", "Rectangles pleins"], ["progress-bar", "Barre"], ["icon", "Icônes"]], (v) => set((m) => { m.design.level.type = v; }))),
      level.type === "icon" ? field("Icône", iconButton(b, level, "icon")) : null)),
  ];
}

function typography(b) {
  const { E } = b, { typography: t } = b.data.metadata, set = setter(b), fonts = E.getFontList();
  const list = h("datalist", { id: "cv-fonts" }, fonts.map((f) => h("option", { value: f.family }, E.getFontDisplayName(f.family))));
  const family = (part, value) => set((m) => {
    const f = fonts.find((x) => x.family === value), near = (want) => f.weights.reduce((a, w) => Math.abs(w - want) < Math.abs(a - want) ? w : a);
    Object.assign(m.typography[part], { fontFamily: value, fontWeights: part === "body" ? [...new Set([near(400), near(600)])] : [near(700)] });
  });
  const part = (key, label) => {
    const x = t[key], f = fonts.find((y) => y.family === x.fontFamily);
    return group(label, h("div", { class: "fields" },
      field("Police", h("input", { list: "cv-fonts", value: x.fontFamily, onchange: (e) => { if (fonts.some((y) => y.family === e.target.value)) family(key, e.target.value); else e.target.value = x.fontFamily; } }), { wide: true }),
      field("Taille (pt)", amount(x.fontSize, (n) => set((m) => { m.typography[key].fontSize = n; }, key + "size"), { min: 6, max: 24, step: 0.5 })),
      field("Interligne", amount(x.lineHeight, (n) => set((m) => { m.typography[key].lineHeight = n; }, key + "line"), { min: 0.5, max: 4, step: 0.05 })),
      f ? h("div", { class: "field wide" }, h("label", {}, key === "body" ? "Graisses, normale puis grasse" : "Graisse"), h("div", { class: "chips" }, f.weights.map((w) => h("button", { type: "button", class: "btn small", "aria-pressed": String(x.fontWeights.includes(w)), onclick: () => set((m) => {
        const now = m.typography[key].fontWeights, next = now.includes(w) ? now.filter((y) => y !== w) : [...now, w].sort();
        if (next.length) m.typography[key].fontWeights = next;
      }) }, w)))) : null));
  };
  return [
    head("Typographie"), list,
    group("Duos", tiles("Duos", t.heading.fontFamily + t.body.fontFamily, PAIRS.map(([a, c]) => [a + c, a, a === c ? "Titres et texte" : "avec " + c]), (v) => { const [a, c] = PAIRS.find(([x, y]) => x + y === v); b.change(() => { family("heading", a); family("body", c); }, { redraw: true }); })),
    part("body", "Texte"), part("heading", "Titres"), toggle("Couper les mots en fin de ligne", t.hyphenation, (on) => set((m) => { m.typography.hyphenation = on; })),
  ];
}

function colours(b) {
  const { colors } = b.data.metadata.design, set = setter(b);
  const one = (key, label) => field(label, h("input", { type: "color", value: hex(colors[key]), oninput: (e) => set((m) => { m.design.colors[key] = rgba(e.target.value); }, key) }));
  return [head("Couleurs"), swatches(b), h("div", { class: "fields" }, one("primary", "Accent"), one("text", "Texte"), one("background", "Fond"))];
}

function page(b) {
  const { E } = b, { page: p } = b.data.metadata, set = setter(b), m4 = E.pageMarginsOf(p);
  const put = (key) => (v) => set((m) => { m.page[key] = v; }), num = (key) => (n) => set((m) => { m.page[key] = n; }, key);
  const side = (key, label) => field(label, amount(m4[key], (n) => set((m) => E.setPageMargins(m.page, { ...E.pageMarginsOf(m.page), [key]: n }), "margin" + key), { min: 0, max: 100 }));
  const names = new Intl.DisplayNames(["fr"], { type: "language" });
  return [
    head("Page"),
    h("div", { class: "fields" },
      field("Format", pick(p.format, [["a4", "A4"], ["letter", "Lettre US"], ["free-form", "Libre, une page continue"]], put("format"))),
      field("Langue des titres et des dates", pick(p.locale, E.supportedLocales.map((l) => [l, names.of(l) ?? l]), put("locale"))),
      field("Dates", pick(E.dateFormatOf(p), E.dateFormatChoices.map((c) => [c, SAMPLE[c]]), (v) => set((m) => E.setDateFormat(m.page, v)))), h("span", {}),
      side("top", "Marge du haut (pt)"), side("bottom", "Marge du bas (pt)"), side("left", "Marge de gauche (pt)"), side("right", "Marge de droite (pt)"),
      field("Espace entre colonnes (pt)", amount(p.gapX, num("gapX"), { min: 0, max: 100 })), field("Espace entre lignes (pt)", amount(p.gapY, num("gapY"), { min: 0, max: 100 }))),
    toggle("Souligner les liens", !p.hideLinkUnderline, (on) => put("hideLinkUnderline")(!on)),
    toggle("Icônes des éléments", !p.hideIcons, (on) => put("hideIcons")(!on)),
    toggle("Icônes des titres", !p.hideSectionIcons, (on) => put("hideSectionIcons")(!on)),
  ];
}

function css(b) {
  const sheet = b.data.metadata.stylesheet, said = h("ul", { class: "cv-said" });
  const look = (text) => said.replaceChildren(...b.E.compileStylesheet({ languageVersion: 1, text }).diagnostics.slice(0, 12).map((d) => h("li", { class: d.severity === "error" ? "error" : "muted" }, `Ligne ${d.range.start.line} : ${d.message}`)));
  const box = h("textarea", { class: "cv-code", rows: 14, spellcheck: "false", "aria-label": "CSS", placeholder: "section[type=\"experience\"] heading { color: var(--primary-color); }", oninput: () => {
    look(box.value);
    b.change((d) => { d.metadata.stylesheet = { mode: "semantic", source: { languageVersion: 1, text: box.value } }; }, { as: "css" });
  } });
  box.value = sheet?.source.text ?? "";
  look(box.value);
  return [head("CSS"), h("p", { class: "muted" }, "Pour aller plus loin que les réglages. C'est le CSS de Reactive Resume : ", h("a", { href: "https://docs.rxresu.me", target: "_blank", rel: "noreferrer" }, "sa documentation"), "."), box, said];
}
