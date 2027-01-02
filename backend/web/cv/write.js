import { h, openDialog, toast } from "../dom.js";
import { icon } from "../icons.js";
import { pickFile, preview as picture } from "../media.js";
import { store, load } from "../store.js";
import { fromPortfolio, hex, rgba, sameEntry } from "./portfolio.js";
import { TYPES, filled, id, newItem, newSection, period, place, sectionOf, titleOf, typeOf } from "./model.js";
import { amount, crumb, field, grip, group, head, pick, sortable, text, toggle, tool } from "./parts.js";
import { rich } from "./rich.js";

export const write = (b) => b.at === "basics" ? basics(b) : b.at ? section(b) : outline(b);

// --- Sommaire
function outline(b) {
  const { data, E } = b, { pages } = data.metadata.layout;
  const row = (key) => {
    const s = sectionOf(data, key), type = typeOf(data, key), name = E.getResumeSectionTitle(data, key);
    const li = h("li", { "data-key": key, class: s.hidden ? "off" : null },
      grip(() => li), h("button", { type: "button", class: "cv-open", onclick: () => b.go(key) }, h("b", {}, name), h("small", {}, key === "summary" ? "Texte" : `${s.items.length} ${s.items.length > 1 ? "éléments" : "élément"}${s.title && TYPES[type].name !== name ? " · " + TYPES[type].name : ""}`)),
      tool(s.hidden ? "eye-off" : "eye", s.hidden ? "Montrer" : "Cacher", () => b.change(() => { s.hidden = !s.hidden; }, { redraw: true })));
    return li;
  };
  const lists = pages.flatMap((page, n) => ["main", "sidebar"].map((column) => {
    const keys = page[column].filter((key) => sectionOf(data, key) && filled(data, key));
    if (!keys.length) return null;
    const ul = h("ul", { class: "cv-rows" }, keys.map(row));
    sortable(ul, "section", (key, at) => b.change(() => {
      const after = keys.filter((k) => k !== key)[at];
      place(data, key, null);
      place(data, key, n, column, after ? page[column].indexOf(after) : Infinity);
    }, { redraw: true }));
    return group(pages.length > 1 ? `Page ${n + 1}, ${column === "main" ? "colonne principale" : "colonne latérale"}` : column === "main" ? "Colonne principale" : "Colonne latérale", ul);
  }));
  return [
    head("Contenu", h("button", { type: "button", class: "btn small", onclick: () => bring(b) }, icon("download"), "Depuis le portfolio")),
    h("ul", { class: "cv-rows" }, h("li", {}, h("button", { type: "button", class: "cv-open", onclick: () => b.go("basics") }, h("b", {}, "Identité"), h("small", {}, [data.basics.name, data.basics.headline].filter(Boolean).join(" · ") || "Nom, métier, coordonnées, photo")))),
    lists,
    h("button", { type: "button", class: "btn", onclick: () => addSection(b) }, icon("plus"), "Ajouter une partie"),
  ];
}

function addSection(b) {
  const { data } = b;
  const shelf = (title, types, act) => types.length ? [h("h3", {}, title), h("div", { class: "cv-shelf" }, types.map((type) => h("button", { type: "button", class: "btn small", onclick: () => { dialog.close(); act(type); } }, TYPES[type].name)))] : [];
  const unused = ["summary", ...Object.keys(data.sections)].filter((key) => !filled(data, key));
  const dialog = h("dialog", { class: "panel", "aria-label": "Ajouter une partie" }, h("header", { class: "bar" }, h("h2", {}, "Ajouter une partie"), tool("x", "Fermer", () => dialog.close())),
    shelf("Parties prévues", unused, (key) => {
      b.change(() => {
        const s = sectionOf(data, key);
        s.hidden = false;
        if (key !== "summary" && !s.items.length) s.items.push(newItem(key));
        if (!data.metadata.layout.pages.some((p) => p.main.includes(key) || p.sidebar.includes(key))) place(data, key, 0, "main");
      });
      b.go(key);
    }),
    shelf("Parties à votre nom", Object.keys(TYPES), (type) => {
      const s = newSection(type);
      s.title = TYPES[type].name;
      s.items.push(newItem(type));
      b.change(() => { data.customSections.push(s); place(data, s.id, 0, "main"); });
      b.go(s.id);
    }));
  openDialog(dialog);
}

/** Reprend des éléments du portfolio, sans toucher à ce qui est déjà dans le CV. */
async function bring(b) {
  await load();
  const { data } = b, lang = store.data[b.lang] ? b.lang : store.data.display.defaultLanguage;
  const found = b.E.parseResumeData({ ...structuredClone(b.E.defaultResumeData), ...(() => {
    const f = fromPortfolio(store.data, lang, b.site), d = structuredClone(b.E.defaultResumeData);
    for (const [key, items] of Object.entries(f.sections)) d.sections[key].items = items;
    return { basics: f.basics, summary: { ...d.summary, content: f.summary }, sections: d.sections };
  })() });
  const chosen = [];
  const line = (label, more, on, act) => { const box = h("input", { type: "checkbox", checked: on }); chosen.push([box, act]); return h("label", { class: "cv-pick" }, box, h("span", {}, h("b", {}, label), more ? h("small", {}, more) : null)); };
  const dialog = h("dialog", { class: "wide", "aria-label": "Depuis le portfolio" }, h("header", { class: "bar" }, h("h2", {}, "Depuis le portfolio"), tool("x", "Fermer", () => dialog.close())),
    h("p", { class: "muted" }, "Cochez ce que vous voulez ajouter. Ce qui est déjà dans le CV n'est pas modifié."),
    line("Identité", "Remplace le nom, le métier et les coordonnées", !data.basics.name, () => { data.basics = { ...found.basics, customFields: data.basics.customFields }; }),
    line("Résumé", "Remplace le texte actuel", !filled(data, "summary"), () => { data.summary.content = found.summary.content; }),
    Object.entries(found.sections).filter(([, s]) => s.items.length).map(([key, s]) => h("details", {}, h("summary", {}, TYPES[key].name, h("small", {}, ` ${s.items.length}`)),
      s.items.map((i) => { const there = data.sections[key].items.some((x) => sameEntry(key, x, i)); const [title, more] = titleOf(key, i); return line(title, there ? "Déjà dans le CV" : more, false, () => data.sections[key].items.push(i)); }))),
    h("div", { class: "ends" }, h("button", { type: "button", class: "btn main", onclick: () => {
      const acts = chosen.filter(([box]) => box.checked);
      dialog.close();
      if (acts.length) b.change(() => acts.forEach(([, act]) => act()), { redraw: true });
    } }, "Ajouter au CV")));
  openDialog(dialog);
}

// --- Identité
function basics(b) {
  const { basics: who, picture: pic } = b.data;
  const set = (key) => (value) => b.change(() => { who[key] = value; }, { as: "basics." + key });
  const photo = (key) => (value) => b.change(() => { pic[key] = value; }, { as: "picture." + key, redraw: key === "url" });
  const tint = (key) => h("input", { type: "color", value: hex(pic[key]), oninput: (e) => photo(key)(rgba(e.target.value)) });
  return [
    crumb("Contenu", () => { b.at = null; b.draw(true); }), head("Identité"),
    h("div", { class: "cv-photo" }, pic.url ? picture(pic.url) : h("i", {}),
      h("div", {}, h("div", { class: "ends" },
        h("button", { type: "button", class: "btn small", onclick: async () => { const url = await pickFile("image/"); if (url) photo("url")(url); } }, pic.url ? "Changer" : "Ajouter une photo"),
        pic.url ? h("button", { type: "button", class: "btn small ghost", onclick: () => photo("url")("") }, "Retirer") : null),
        pic.url ? null : h("small", { class: "muted" }, "Beaucoup de logiciels de tri ignorent les photos."))),
    pic.url ? h("details", { class: "cv-fold" }, h("summary", {}, "Réglages de la photo"), h("div", { class: "fields" },
      toggle("Afficher la photo", !pic.hidden, (on) => photo("hidden")(!on)),
      field("Cadrage", pick(pic.fit, [["cover", "Remplir le cadre"], ["contain", "Image entière"]], photo("fit"))),
      field("Taille (pt)", amount(pic.size, photo("size"), { min: 32, max: 512 })), field("Largeur ÷ hauteur", amount(pic.aspectRatio, photo("aspectRatio"), { min: 0.5, max: 2.5, step: 0.05 })),
      field("Arrondi (pt)", amount(pic.borderRadius, photo("borderRadius"), { min: 0, max: 100 })), field("Rotation (°)", amount(pic.rotation, photo("rotation"), { min: 0, max: 360 })),
      field("Bordure (pt)", amount(pic.borderWidth, photo("borderWidth"), { min: 0, max: 20 })), field("Couleur de la bordure", tint("borderColor")),
      field("Ombre (pt)", amount(pic.shadowWidth, photo("shadowWidth"), { min: 0, max: 40 })), field("Couleur de l'ombre", tint("shadowColor")))) : null,
    h("div", { class: "fields" },
      field("Nom complet", text(who.name, set("name")), { wide: true }), field("Métier", text(who.headline, set("headline")), { wide: true }),
      field("Email", text(who.email, set("email"), { type: "email" })), field("Téléphone", text(who.phone, set("phone"), { type: "tel" })),
      field("Lieu", text(who.location, set("location")), { wide: true }),
      field("Site", text(who.website.url, (v) => b.change(() => { who.website.url = v; }, { as: "site" }), { type: "url", placeholder: "https://" })),
      field("Texte affiché pour le site", text(who.website.label, (v) => b.change(() => { who.website.label = v; }, { as: "site.label" })))),
    group("Autres coordonnées", h("ul", { class: "cv-rows plain" }, who.customFields.map((c, i) => h("li", {},
      iconButton(b, c, "icon"), text(c.text, (v) => b.change(() => { c.text = v; }, { as: c.id }), { "aria-label": "Texte", placeholder: "Texte" }), text(c.link, (v) => b.change(() => { c.link = v; }, { as: c.id + "l" }), { "aria-label": "Lien", placeholder: "Lien, facultatif" }),
      tool("trash-2", "Retirer", () => b.change(() => who.customFields.splice(i, 1), { redraw: true }))))),
      h("button", { type: "button", class: "btn small", onclick: () => b.change(() => who.customFields.push({ id: id(), icon: "link", text: "", link: "" }), { redraw: true }) }, icon("plus"), "Ajouter")),
  ];
}

// --- Une partie
function section(b) {
  const { data, E, at } = b, s = sectionOf(data, at), type = typeOf(data, at), custom = !data.sections[at] && at !== "summary";
  const set = (key, redraw) => (value) => b.change(() => { s[key] = value; }, { as: at + key, redraw });
  const auto = { ...s, title: "" };
  const given = E.getResumeSectionTitle({ ...data, summary: at === "summary" ? auto : data.summary, sections: { ...data.sections, [at]: auto }, customSections: data.customSections.map((c) => c === s ? auto : c) }, at);
  return [
    crumb("Contenu", () => { b.at = null; b.draw(true); }),
    head(E.getResumeSectionTitle(data, at), tool(s.hidden ? "eye-off" : "eye", s.hidden ? "Montrer" : "Cacher", () => set("hidden", true)(!s.hidden)),
      custom ? tool("trash-2", "Supprimer la partie", () => { b.at = null; b.change(() => { place(data, at, null); data.customSections.splice(data.customSections.indexOf(s), 1); }, { redraw: true }); toast("Partie supprimée. Ctrl+Z la ramène."); }) : null),
    h("details", { class: "cv-fold" }, h("summary", {}, "Titre et présentation"), h("div", { class: "fields" },
      field("Titre", text(s.title, set("title"), { placeholder: given })), at === "summary" ? null : field("Colonnes", pick(String(s.columns), [1, 2, 3, 4, 5, 6].map((n) => [String(n), String(n)]), (v) => set("columns")(Number(v)))),
      field("Icône", iconButton(b, s, "icon")),
      type === "skills" ? field("Mots-clés", pick(s.keywordLayout ?? "inline", [["inline", "Sur une ligne"], ["list", "En liste"]], set("keywordLayout"))) : null,
      at === "skills" ? field("Disposition", pick(s.layout, [["default", "Une par ligne"], ["inline", "À la suite"]], set("layout"))) : null,
      toggle("Afficher le titre", s.showHeading !== false, set("showHeading")), toggle("Garder la partie d'un seul bloc", s.keepTogether, set("keepTogether")), toggle("Commencer sur une nouvelle page", s.startOnNewPage, set("startOnNewPage")))),
    at === "summary" ? rich(s.content, "Résumé", set("content")) : entries(b, s, type),
  ];
}

let unfolded = null;
function entries(b, s, type) {
  const rows = s.items.map((item, i) => {
    const [title, more] = titleOf(type, item), open = unfolded === item.id || s.items.length === 1;
    const li = h("li", { "data-key": item.id, class: item.hidden ? "off" : null }, h("div", { class: "line" }, grip(() => li),
      h("button", { type: "button", class: "cv-open", "aria-expanded": String(open), onclick: () => { unfolded = open ? null : item.id; b.draw(); } }, h("b", {}, title), more ? h("small", {}, more) : null),
      tool(item.hidden ? "eye-off" : "eye", item.hidden ? "Montrer" : "Cacher", () => b.change(() => { item.hidden = !item.hidden; }, { redraw: true })),
      tool("copy", "Dupliquer", () => b.change(() => s.items.splice(i + 1, 0, { ...structuredClone(item), id: id() }), { redraw: true })),
      tool("trash-2", "Retirer", () => { b.change(() => s.items.splice(i, 1), { redraw: true }); toast("Retiré. Ctrl+Z le ramène."); })),
      open ? h("div", { class: "fields" }, Object.entries(TYPES[type].fields).map(([key, [label, kind]]) => control(b, item, key, label, kind))) : null);
    return li;
  });
  const ul = h("ul", { class: "cv-rows" }, rows);
  sortable(ul, "item", (key, at) => b.change(() => { const [x] = s.items.splice(s.items.findIndex((i) => i.id === key), 1); s.items.splice(at, 0, x); }, { redraw: true }));
  return [rows.length ? ul : null, h("button", { type: "button", class: "btn", onclick: () => { const item = newItem(type); unfolded = item.id; b.change(() => s.items.push(item), { redraw: true }); } }, icon("plus"), "Ajouter " + TYPES[type].one)];
}

function control(b, item, key, label, kind) {
  const set = (value) => b.change(() => { item[key] = value; }, { as: item.id + key });
  if (kind === "rich") return h("div", { class: "field wide" }, h("label", {}, label), rich(item[key], label, set));
  if (kind === "range" || kind === "single") return when(b, item, label, kind === "single");
  if (kind === "level") return field(label, pick(String(item.level), [["0", "Ne pas afficher"], ...[1, 2, 3, 4, 5].map((n) => [String(n), `${n} sur 5`])], (v) => set(Number(v))));
  if (kind === "icon") return field(label, iconButton(b, item, key));
  if (kind === "words") return field(label, text(item[key].join(", "), (v) => set(v.split(",").map((x) => x.trim()).filter(Boolean))), { wide: true, help: "Séparés par des virgules" });
  if (kind === "link") {
    const site = item.website;
    const put = (k) => (v) => b.change(() => { site[k] = v; }, { as: item.id + k });
    return [field(label, text(site.url, put("url"), { type: "url", placeholder: "https://" })), field("Texte du lien", text(site.label, put("label"))), toggle("Mettre le lien sur le titre", site.inlineLink, put("inlineLink"))];
  }
  if (kind === "roles") return h("div", { class: "field wide" }, h("label", {}, label), item.roles.map((role, i) => h("div", { class: "cv-role fields" },
    field("Poste", text(role.position, (v) => b.change(() => { role.position = v; }, { as: role.id }))), tool("trash-2", "Retirer ce poste", () => b.change(() => item.roles.splice(i, 1), { redraw: true })),
    when(b, role, "Dates", false), h("div", { class: "field wide" }, rich(role.description, "Description", (v) => b.change(() => { role.description = v; }, { as: role.id + "d" }))))),
    h("button", { type: "button", class: "btn small", onclick: () => b.change(() => item.roles.push({ id: id(), position: "", period: "", dates: { start: null, end: null, present: false }, description: "" }), { redraw: true }) }, icon("plus"), "Ajouter un poste"));
  return field(label, text(item[key], set), { wide: key === "companyDescription" });
}

const MONTHS = Array.from({ length: 12 }, (_, i) => [String(i + 1).padStart(2, "0"), new Date(2024, i).toLocaleDateString("fr-FR", { month: "long" })]);
function when(b, item, label, single) {
  const d = item.dates ?? { start: null, end: null, present: false, ...(period(item) ? { raw: period(item) } : {}) };
  const save = (values, redraw) => b.change(() => { item.dates = { ...d, ...values }; for (const k of Object.keys(item.dates)) if (item.dates[k] === undefined) delete item.dates[k]; }, { as: item.id + "dates", redraw });
  const point = (key, name) => {
    const [year = "", month = ""] = (d[key] ?? "").split("-");
    const y = h("input", { inputmode: "numeric", maxlength: 4, placeholder: "Année", value: year, "aria-label": `${name}, année` }), m = pick(month, [["", "Mois"], ...MONTHS], () => send(), { "aria-label": `${name}, mois` });
    const send = () => { if (y.value === "" || /^\d{4}$/.test(y.value)) { d[key] = y.value ? y.value + (m.value ? "-" + m.value : "") : null; save({ [key]: d[key] }); } };
    y.oninput = send;
    return h("div", { class: "cv-date" }, m, y);
  };
  const free = d.raw !== undefined;
  return h("div", { class: "field wide" }, h("label", {}, label),
    free ? text(d.raw, (v) => { d.raw = v; save({ raw: v }); }, { "aria-label": label }) : h("div", { class: "cv-dates" }, point("start", single ? label : "Début"), single || d.present ? null : [h("span", { class: "muted" }, "à"), point("end", "Fin")]),
    h("div", { class: "cv-dates" }, free || single ? null : toggle("En cours", d.present, (on) => save({ present: on, end: on ? null : d.end }, true)),
      free || single || d.present ? null : toggle("Fin prévue", d.expected, (on) => save({ expected: on || undefined })),
      toggle("Texte libre", free, (on) => save({ raw: on ? period({ dates: { ...d, raw: undefined } }) : undefined }, true))));
}

// --- Icônes
let drawings = null;
export function iconButton(b, holder, key) {
  const show = h("button", { type: "button", class: "btn small", onclick: () => pickIcon() });
  const paint = async () => {
    drawings ??= await b.E.loadIcons();
    show.replaceChildren(holder[key] && drawings[holder[key]] ? glyph(drawings[holder[key]]) : "Aucune", h("span", { class: "sr" }, "Choisir une icône"));
  };
  const pickIcon = () => {
    const found = h("div", { class: "cv-icons" }), search = h("input", { type: "search", placeholder: "Chercher en anglais : phone, code, star", "aria-label": "Chercher une icône" });
    const list = () => found.replaceChildren(...Object.keys(drawings).filter((n) => n.includes(search.value.trim().toLowerCase().replace(/\s+/g, "-"))).slice(0, 120).map((n) => h("button", { type: "button", title: n, "aria-label": n, onclick: () => take(n) }, glyph(drawings[n]))));
    const take = (n) => { dialog.close(); b.change(() => { holder[key] = n; }); paint(); };
    search.oninput = list;
    const dialog = h("dialog", { class: "panel", "aria-label": "Choisir une icône" }, h("header", { class: "bar" }, h("h2", {}, "Icône"), h("button", { type: "button", class: "btn small", onclick: () => take("") }, "Aucune"), tool("x", "Fermer", () => dialog.close())), search, found);
    list();
    openDialog(dialog);
  };
  paint();
  return show;
}
const glyph = (paths) => { const el = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="20" height="20" fill="currentColor" aria-hidden="true">${paths}</svg>`, "image/svg+xml").documentElement; return document.importNode(el, true); };
