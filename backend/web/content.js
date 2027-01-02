import { h, pageHead, toast } from "./dom.js";
import { LANGS, leaf, view, words } from "./fields.js";
import { icon } from "./icons.js";
import { preview } from "./media.js";
import { AT_END, MODELS, NAMES, SECTIONS, WORDS, ordered, subtitleOf, titleOf } from "./sections.js";
import { changed, load, store } from "./store.js";

const LISTS = new Set(["work", "journey", "stack", "community", "posts"]);
const open = new WeakSet(); // éléments dépliés

const blank = (v) => Array.isArray(v) ? [] : v && typeof v === "object"
  ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, blank(x)])) : typeof v === "boolean" ? false : "";

// Un texte écrit dans une langue et vide dans l'autre se signale sur la ligne.
function missing(a, b) {
  if (typeof a === "string") return !a !== !b;
  if (Array.isArray(a)) return a.some((x, i) => missing(x, b[i]));
  return Boolean(a && typeof a === "object") && Object.keys(a).some((k) => !WORDS.has(k) && missing(a[k], b[k]));
}

const square = (name, label, props) => h("button", { type: "button", class: "square", "aria-label": label, title: label, ...props }, icon(name));

// Les deux langues gardent toujours le même nombre d'éléments, dans le même
// ordre : chaque geste sur une liste s'applique aux deux.
function list(key, holders, name = NAMES[key]) {
  const lists = holders.map((o) => o[key]);
  const model = MODELS[key] ?? (lists[0][0] ? structuredClone(lists[0][0]) : { name: "", url: "" });
  const rows = h("ul", { class: "items" });
  const count = h("span", { class: "count" });
  const each = (change) => { lists.forEach(change); changed(); draw(); };
  const move = (from, to, focus) => {
    if (to < 0 || to >= lists[0].length || from === to) return;
    each((l) => l.splice(to, 0, l.splice(from, 1)[0]));
    if (!focus) return;
    const [same, other] = ["up", "down"].map((c) => rows.children[to].querySelector(`:scope > .line .${c}`)).sort((a) => a.classList.contains(focus) ? -1 : 1);
    (same.disabled ? other : same).focus();
  };
  const remove = (i) => {
    const gone = lists.map((l) => l[i]);
    each((l) => l.splice(i, 1));
    toast(`« ${titleOf(gone[0])} » est retiré.`, { label: "Annuler", act: () => {
      lists.forEach((l, n) => l.splice(i, 0, gone[n]));
      changed();
      draw();
    } });
  };

  const row = (item, i) => {
    const pair = lists.map((l) => l[i]);
    const lang = view.lang === "en" ? 1 : 0;
    const title = h("b", {}), subtitle = h("small", {}), marks = h("span", { class: "chips" });
    const name = () => {
      title.textContent = titleOf(pair[lang]);
      subtitle.textContent = subtitleOf(pair[lang]);
      marks.replaceChildren(...[
        item.featured ? h("span", { class: "chip on" }, "En avant") : null,
        missing(...pair) ? h("span", { class: "chip warn" }, "Traduction à compléter") : null].filter(Boolean));
    };
    name();
    const body = h("div", { class: "body" });
    const picture = item.image || item.photo || item.icon;
    const toggle = h("button", { type: "button", class: "opener", onclick: () => show(!open.has(item)) },
      picture ? h("span", { class: item.icon ? "thumb icon" : "thumb" }, preview(picture)) : item.year ? h("span", { class: "thumb year" }, item.year) : null,
      h("span", { class: "names" }, title, subtitle), marks, h("span", { class: "turn" }, icon("chevron-down")));
    const show = (on) => {
      if (on) { open.add(item); if (!body.childElementCount) body.append(...blocks(pair)); } else open.delete(item);
      toggle.setAttribute("aria-expanded", String(on));
      body.hidden = !on;
      li.classList.toggle("open", on);
    };
    const li = h("li", {},
      h("div", { class: "line" }, h("span", { class: "grip", title: "Glisser pour déplacer", onpointerdown: () => { li.draggable = true; }, onpointerup: () => { li.draggable = false; } }, icon("grip-vertical")),
        toggle,
        h("span", { class: "acts" },
          square("arrow-up", "Monter", { class: "square up", disabled: i === 0, onclick: () => move(i, i - 1, "up") }),
          square("arrow-down", "Descendre", { class: "square down", disabled: i === lists[0].length - 1, onclick: () => move(i, i + 1, "down") }),
          square("trash-2", `Retirer ${titleOf(item)}`, { class: "square bad", onclick: () => remove(i) }))),
      body);
    body.addEventListener("input", name);
    body.addEventListener("change", name);
    li.addEventListener("dragstart", (event) => {
      if (event.target !== li) return;
      event.stopPropagation();
      event.dataTransfer.effectAllowed = "move";
      rows.dragged = li;
      requestAnimationFrame(() => li.classList.add("moving"));
    });
    li.addEventListener("dragend", (event) => {
      if (event.target !== li) return;
      event.stopPropagation();
      li.draggable = false;
      li.classList.remove("moving");
      rows.dragged = null;
      const to = [...rows.children].indexOf(li);
      if (to !== i) move(i, to);
    });
    show(open.has(item));
    return li;
  };
  rows.addEventListener("dragover", (event) => {
    const moving = rows.dragged;
    if (!moving) return;
    event.preventDefault();
    const over = [...rows.children].find((x) => { const b = x.getBoundingClientRect(); return event.clientY >= b.top && event.clientY <= b.bottom; });
    if (!over || over === moving) return;
    const box = over.getBoundingClientRect();
    over[event.clientY < box.top + box.height / 2 ? "before" : "after"](moving);
  });

  const find = h("input", { type: "search", placeholder: "Filtrer", "aria-label": `Filtrer ${name}`, oninput: () => sift() });
  const sift = () => {
    const wanted = find.value.trim().toLowerCase();
    [...rows.children].forEach((li, i) => { li.hidden = Boolean(wanted) && !lists.some((l) => titleOf(l[i]).toLowerCase().includes(wanted)); });
  };
  const draw = () => {
    count.textContent = lists[0].length;
    rows.replaceChildren(...(lists[0].length ? lists[0].map(row) : [h("li", { class: "empty" }, "Rien pour l'instant.")]));
    sift();
  };
  const add = () => {
    find.value = "";
    const fresh = lists.map(() => blank(model));
    open.add(fresh[0]);
    each((l) => { const item = fresh[lists.indexOf(l)]; if (AT_END.has(key)) l.push(item); else l.unshift(item); });
    const li = rows.children[AT_END.has(key) ? lists[0].length - 1 : 0];
    li.scrollIntoView({ block: "center", behavior: "smooth" });
    li.querySelector(".body input, .body textarea")?.focus({ preventScroll: true });
  };
  draw();
  return h("section", { class: "list" },
    h("header", { class: "bar" }, h("h2", {}, name, count), h("div", { class: "ends" }, lists[0].length > 7 ? find : null,
      h("button", { type: "button", class: "btn small", onclick: add }, icon("plus"), "Ajouter"))),
    rows);
}

function blocks(holders) {
  const out = [];
  let group = null;
  for (const key of ordered(holders[0])) {
    const value = holders[0][key];
    if (Array.isArray(value) && !WORDS.has(key)) { group = null; out.push(list(key, holders)); continue; }
    if (value && typeof value === "object" && !WORDS.has(key)) {
      group = null;
      out.push(h("section", { class: "part" }, h("h2", {}, NAMES[key] ?? key), blocks(holders.map((o) => o[key]))));
      continue;
    }
    if (!group) out.push(group = h("div", { class: "fields" }));
    group.append(WORDS.has(key) ? words(key, holders) : leaf(key, holders));
  }
  return out;
}

export async function content({ reload, sub }) {
  await load();
  const key = SECTIONS[sub] ? sub : "work";
  const [title, , text] = SECTIONS[key];
  const both = LANGS.map(([lang]) => store.data[lang]);
  const body = Array.isArray(both[0][key]) ? [list(key, both, title)] : blocks(both.map((b) => b[key]));
  // La liste est ce qu'on vient changer : elle passe avant les titres de la partie.
  if (LISTS.has(key)) {
    body.sort((a, b) => b.matches("section") - a.matches("section"));
    const i = body.findIndex((x) => x.matches(".fields"));
    if (i > 0) body[i] = h("section", { class: "part" }, h("h2", {}, "Textes de la partie"), body[i]);
  }
  const choose = h("div", { class: "seg", role: "group", "aria-label": "Langue à l'écran" }, [["both", "Les deux"], ["fr", "Français"], ["en", "Anglais"]].map(([value, label]) =>
    h("button", { type: "button", "aria-pressed": String(view.lang === value), onclick: () => { view.lang = value; reload(); } }, label)));
  return [pageHead(title, text, choose), h("div", { class: "editor" }, body)];
}
