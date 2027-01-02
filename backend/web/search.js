import { api, h, openDialog } from "./dom.js";
import { jump } from "./content.js";
import { icon } from "./icons.js";
import { frenchName } from "./languages.js";
import { NAMES, SECTIONS, titleOf } from "./sections.js";
import { load, store } from "./store.js";

const fold = (text) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Tous les textes du brouillon, avec le chemin qui y mène. */
function texts(data) {
  const out = [], seen = new Set();
  const walk = (value, section, path, trail, lang) => {
    if (typeof value === "string") {
      const same = section + path.join() + value;
      if (!value.trim() || seen.has(same)) return;
      seen.add(same);
      out.push({ kind: "Contenu", title: value, more: [SECTIONS[section][0], ...trail, lang ? frenchName(lang) : ""].filter(Boolean).join(" · "), image: SECTIONS[section][1], go: () => jump(section, path, value, lang) });
    } else if (Array.isArray(value)) value.forEach((x, i) => walk(x, section, [...path, i], x && typeof x === "object" ? [...trail, titleOf(x).slice(0, 40)] : trail, lang));
    else if (value && typeof value === "object") for (const [key, x] of Object.entries(value)) walk(x, section, [...path, key], x && typeof x === "object" ? trail : [...trail, NAMES[key] ?? key], lang);
  };
  for (const lang of data.display.languages) for (const key of Object.keys(SECTIONS)) if (data[lang]?.[key]) walk(data[lang][key], key, [], [], lang);
  for (const key of ["theme", "settings"]) walk(data[key], key, [], [], "");
  return out;
}

let opened = false;
/** Une seule recherche pour les pages, les textes, les CV, les fichiers et les visiteurs. */
export async function search(pages, actions) {
  if (opened || document.querySelector("dialog[open]")) return;
  opened = true;
  const input = h("input", { type: "search", placeholder: "Une page, un texte, un CV, un visiteur", "aria-label": "Rechercher", role: "combobox", "aria-expanded": "true", "aria-controls": "found", autocomplete: "off" });
  const list = h("ul", { id: "found", role: "listbox", "aria-label": "Résultats" });
  const dialog = h("dialog", { class: "search", "aria-label": "Recherche" }, h("div", { class: "search-field" }, icon("search"), input, h("kbd", {}, "Échap")), list);
  const hash = (to) => () => { location.hash = to; };
  let rows = [...pages.map(([key, title, image, more]) => ({ kind: "Pages", title, more, image, go: hash(key) })), ...actions.map((a) => ({ kind: "Actions", ...a }))];
  let found = [], at = 0;
  const mark = () => [...list.querySelectorAll("[role=option]")].forEach((el, i) => {
    el.setAttribute("aria-selected", String(i === at));
    if (i === at) { input.setAttribute("aria-activedescendant", el.id); el.scrollIntoView({ block: "nearest" }); }
  });
  const choose = (row) => { dialog.close(); row.go(); };
  const draw = () => {
    const words = fold(input.value).split(/\s+/).filter(Boolean);
    const score = (row) => {
      const title = fold(row.title), all = title + " " + fold(row.more ?? "");
      if (!words.every((w) => all.includes(w))) return -1;
      return (row.kind === "Pages" ? 4 : row.kind === "Contenu" ? 0 : 2) + (title.startsWith(words[0] ?? "") ? 3 : words.every((w) => title.includes(w)) ? 1 : 0);
    };
    const kept = words.length ? rows.map((row) => [score(row), row]).filter(([s]) => s >= 0).sort((a, b) => b[0] - a[0]).map(([, row]) => row) : rows.filter((row) => row.kind === "Pages" || row.kind === "Actions");
    const kinds = [...new Set(kept.map((row) => row.kind))];
    const groups = kinds.map((kind) => [kind, kept.filter((row) => row.kind === kind).slice(0, words.length ? 7 : 30)]);
    found = groups.flatMap(([, some]) => some);
    at = 0;
    let n = 0;
    list.replaceChildren(...groups.flatMap(([kind, some]) => [h("li", { class: "search-kind", role: "presentation" }, kind), ...some.map((row) => {
      const i = n++;
      return h("li", { role: "option", id: "found-" + i, onclick: () => choose(row), onmousemove: () => { if (at !== i) { at = i; mark(); } } }, icon(row.image), h("span", {}, h("b", {}, row.title), row.more ? h("small", {}, row.more) : null));
    })]));
    if (!found.length) list.append(h("li", { class: "empty" }, "Rien ne correspond."));
    mark();
  };
  input.addEventListener("input", draw);
  input.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); at = (at + (event.key === "ArrowDown" ? 1 : -1) + found.length) % (found.length || 1); mark(); }
    if (event.key === "Enter" && found[at]) { event.preventDefault(); choose(found[at]); }
  });
  draw();
  openDialog(dialog, () => { opened = false; });
  input.focus();
  // Le reste arrive ensuite ; une liste qui manque n'empêche pas de chercher dans les autres.
  const more = [
    (store.data ? Promise.resolve() : load()).then(() => texts(store.data)),
    api("resumes").then((r) => r.map((x) => ({ kind: "CV et lettres", title: x.name, more: frenchName(x.lang), image: "file-text", go: hash("cv/" + x.id) }))),
    api("media").then((r) => r.map((x) => ({ kind: "Fichiers", title: x.name, more: x.mime, image: "image", go: hash("fichiers") }))),
    api("visitors").then((r) => r.visitors.filter((v) => v.name).map((v) => ({ kind: "Visiteurs", title: v.name, more: [v.city, v.country].filter(Boolean).join(", "), image: "users", go: hash("visiteurs/" + v.id) }))),
  ];
  for (const some of more) some.then((extra) => { const keep = at; rows = rows.concat(extra); draw(); if (!input.value) { at = keep; mark(); } }).catch(() => {});
}
