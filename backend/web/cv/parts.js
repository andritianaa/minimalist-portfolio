import { h } from "../dom.js";
import { icon } from "../icons.js";

let count = 0;
export const field = (label, control, { wide = false, help } = {}) => {
  const key = "cv-" + ++count;
  const target = control.matches?.("input, select, textarea") ? control : null;
  if (target) target.id = key;
  return h("div", { class: wide ? "field wide" : "field" }, h("label", target ? { for: key } : {}, label), control, help ? h("small", { class: "muted" }, help) : null);
};
export const text = (value, change, props = {}) => h("input", { type: "text", value: value ?? "", oninput: (e) => change(e.target.value), ...props });
export const amount = (value, change, { min, max, step = 1 }) => h("input", { type: "number", value, min, max, step, onchange: (e) => {
  const n = Math.min(max, Math.max(min, Number(e.target.value.replace(",", "."))));
  if (Number.isFinite(n)) change(n);
  e.target.value = Number.isFinite(n) ? n : value;
} });
export const pick = (value, options, change, props = {}) => {
  const el = h("select", { ...props, onchange: () => change(el.value) }, options.map(([v, label]) => h("option", { value: v }, label)));
  el.value = value;
  return el;
};
export const toggle = (label, on, change, help) => h("label", { class: "switch cv-switch" }, h("input", { type: "checkbox", role: "switch", checked: !!on, onchange: (e) => change(e.target.checked) }), h("span", {}, label, help ? h("small", { class: "muted" }, help) : null));
/** Des cases à choisir : [valeur, nom, détail ou dessin]. */
export const tiles = (legend, value, options, change) => h("div", { class: "cv-tiles", role: "group", "aria-label": legend }, options.map(([v, label, more]) =>
  h("button", { type: "button", "aria-pressed": String(v === value), onclick: () => change(v) }, h("b", {}, label), more ? h("small", {}, more) : null)));
export const crumb = (label, back) => h("button", { type: "button", class: "cv-crumb", onclick: back }, icon("arrow-left"), label);
export const head = (title, ...ends) => h("div", { class: "cv-head" }, h("h1", {}, title), ends);
export const group = (title, ...children) => h("section", { class: "cv-group" }, title ? h("h2", {}, title) : null, children);
export const tool = (name, label, act, props = {}) => h("button", { type: "button", class: "square", "aria-label": label, title: label, onclick: act, ...props }, icon(name));

/** Des lignes que l'on glisse, d'une liste à l'autre si elles partagent le même `kind`. */
let held = null;
export function sortable(ul, kind, drop) {
  ul.addEventListener("dragstart", (e) => { const li = e.target.closest("li[data-key]"); if (!li || li.parentElement !== ul) return; held = { kind, key: li.dataset.key }; li.classList.add("held"); e.dataTransfer.effectAllowed = "move"; e.stopPropagation(); });
  ul.addEventListener("dragend", () => { held = null; document.querySelectorAll(".held, .over").forEach((x) => x.classList.remove("held", "over")); });
  ul.addEventListener("dragover", (e) => {
    if (held?.kind !== kind) return;
    e.preventDefault();
    ul.querySelectorAll(".over").forEach((x) => x.classList.remove("over"));
    e.target.closest("li[data-key]")?.classList.add("over");
  });
  ul.addEventListener("drop", (e) => {
    if (held?.kind !== kind) return;
    e.preventDefault();
    e.stopPropagation();
    const { key } = held, li = e.target.closest("li[data-key]"), rows = [...ul.children].filter((x) => x.dataset.key && x.dataset.key !== key);
    held = null;
    if (li?.dataset.key === key) return drop.cancel?.();
    let at = li ? rows.indexOf(li) : rows.length;
    if (li && e.clientY > li.getBoundingClientRect().top + li.offsetHeight / 2) at++;
    drop(key, at);
  });
}
export const grip = (li) => h("span", { class: "grip", title: "Glisser pour déplacer", onpointerdown: () => { li().draggable = true; }, onpointerup: () => { li().draggable = false; } }, icon("grip-vertical"));
