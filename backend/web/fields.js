import { h, toast } from "./dom.js";
import { icon } from "./icons.js";
import { pickFile, preview, send } from "./media.js";
import { FILES, LONG, NAMES, SHARED } from "./sections.js";
import { changed } from "./store.js";

export const LANGS = [["fr", "Français"], ["en", "Anglais"]];
let ids = 0;
const nextId = () => "f" + ++ids;

/** Les langues à l'écran : "both", "fr" ou "en". */
export const view = {
  get lang() { return localStorage.getItem("admin-lang") ?? "both"; },
  set lang(value) { localStorage.setItem("admin-lang", value); },
};

function file(key, holder, id, set) {
  const kind = key === "cv" ? "application/pdf" : "image/";
  const path = h("input", { id, value: holder[key], placeholder: "Aucun fichier", spellcheck: "false", oninput: (e) => { set(e.target.value); swap(); } });
  const shown = h("div", { class: key === "icon" ? "drop icon" : key === "cv" ? "drop pdf" : "drop" });
  const swap = () => shown.replaceChildren(path.value ? preview(path.value) : h("span", { class: "muted" }, "Déposez un fichier ici"));
  const take = (value) => { path.value = value; set(value); swap(); };
  const over = (on) => (event) => { event.preventDefault(); shown.classList.toggle("over", on); };
  shown.addEventListener("dragover", over(true));
  shown.addEventListener("dragleave", over(false));
  shown.addEventListener("drop", async (event) => {
    over(false)(event);
    const [dropped] = event.dataTransfer.files;
    if (!dropped) return;
    if (!dropped.type.startsWith(kind)) { toast(key === "cv" ? "Le CV doit être un PDF." : "Il faut une image JPEG, PNG ou WebP.", { bad: true }); return; }
    const row = await send(dropped);
    if (row) take(`/media/${row.file}`);
  });
  swap();
  return h("div", { class: "file" }, shown, h("div", { class: "file-side" }, path, h("div", { class: "ends" },
    h("button", { type: "button", class: "btn small", onclick: async () => {
      const chosen = await pickFile(kind);
      if (chosen) take(chosen);
    } }, icon("image"), "Choisir"),
    h("button", { type: "button", class: "btn small ghost", onclick: () => take("") }, "Retirer"))));
}

function input(key, holder, id, after) {
  const set = (value) => { holder[key] = value; after?.(value); changed(); };
  if (FILES.has(key)) return file(key, holder, id, set);
  const props = { id, value: holder[key], oninput: (e) => set(e.target.value) };
  return LONG.has(key) ? h("textarea", { ...props, rows: 3 }) : h("input", props);
}

const both = (key, draw) => h("div", { class: "pair" }, LANGS.map(([lang, label], i) => {
  if (view.lang !== "both" && view.lang !== lang) return null;
  const id = nextId();
  return h("div", { class: "field" }, h("label", { for: id }, NAMES[key] ?? key, h("span", { class: "tag", title: label }, lang.toUpperCase())), draw(i, id));
}));

export function leaf(key, holders) {
  const name = NAMES[key] ?? key;
  if (typeof holders[0][key] === "boolean") {
    const toggle = h("input", { type: "checkbox", role: "switch", checked: holders[0][key], onchange: (e) => { holders.forEach((o) => { o[key] = e.target.checked; }); changed(); } });
    return h("label", { class: "field switch" }, toggle, h("span", {}, name));
  }
  if (!SHARED.has(key) || holders[0][key] !== holders[1][key]) return both(key, (i, id) => input(key, holders[i], id));
  const id = nextId();
  const box = h("div", { class: FILES.has(key) ? "field full" : "field" }, h("label", { for: id }, name),
    input(key, holders[0], id, (value) => { holders[1][key] = value; }));
  if (FILES.has(key) && key !== "icon") {
    box.append(h("button", { type: "button", class: "link", onclick: () => box.replaceWith(both(key, (i, own) => input(key, holders[i], own))) }, "Mettre une version par langue"));
  }
  return box;
}

function tags(id, lists, key) {
  const words = () => lists[0][key];
  const add = h("input", { id, placeholder: "Ajouter, puis Entrée" });
  const put = (next) => { lists.forEach((o) => { o[key] = [...next]; }); changed(); draw(); };
  const commit = () => {
    const more = add.value.split(",").map((x) => x.trim()).filter((x) => x && !words().includes(x));
    add.value = "";
    if (more.length) put([...words(), ...more]);
  };
  add.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === ",") { event.preventDefault(); commit(); add.focus(); }
    if (event.key === "Backspace" && !add.value && words().length) { put(words().slice(0, -1)); add.focus(); }
  });
  add.addEventListener("change", commit);
  const box = h("div", { class: "words" });
  const draw = () => box.replaceChildren(...words().map((word) => h("span", { class: "word" }, word,
    h("button", { type: "button", "aria-label": `Retirer ${word}`, onclick: () => { put(words().filter((x) => x !== word)); add.focus(); } }, icon("x")))), add);
  draw();
  return box;
}

/** Une liste de mots (technologies) : une seule pour les deux langues quand elles sont pareilles. */
export function words(key, holders) {
  if (JSON.stringify(holders[0][key]) !== JSON.stringify(holders[1][key])) return both(key, (i, id) => tags(id, [holders[i]], key));
  const id = nextId();
  return h("div", { class: "field full" }, h("label", { for: id }, NAMES[key] ?? key), tags(id, holders, key));
}
