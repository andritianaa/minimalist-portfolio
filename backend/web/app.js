import { api, h, toast } from "./dom.js";
import { closeBuilder } from "./cv/builder.js";
import { resumes } from "./cv/list.js";
import { account } from "./account.js";
import { content } from "./content.js";
import { icon } from "./icons.js";
import { media, readFrom } from "./media.js";
import { search } from "./search.js";
import { SECTIONS } from "./sections.js";
import { stats } from "./stats.js";
import { forget, history, listen, load, paint, publish, save, store } from "./store.js";
import { visitors } from "./visitors.js";

const app = document.getElementById("app");
const SCREENS = {
  visites: ["Visites", stats],
  visiteurs: ["Visiteurs", visitors],
  contenu: ["Contenu", content],
  cv: ["CV et lettres", resumes],
  fichiers: ["Fichiers", media],
  compte: ["Compte", account],
};
const MENU = [
  ["", [["visites", "Visites", "chart-no-axes-column"], ["visiteurs", "Visiteurs", "users"]]],
  ["Contenu du site", Object.entries(SECTIONS).map(([key, [title, image]]) => ["contenu/" + key, title, image])],
  ["Candidatures", [["cv", "CV et lettres", "file-text"]]],
  ["Réglages", [["fichiers", "Fichiers", "image"], ["compte", "Compte", "lock"]]],
];
const narrow = matchMedia("(max-width: 900px)");
let me = null;
let turn = 0;

function where() {
  const [key, sub] = location.hash.slice(1).split("/");
  if (!SCREENS[key]) return ["visites"];
  return key === "contenu" ? [key, SECTIONS[sub] ? sub : "work"] : [key, sub];
}

function login() {
  document.title = "Connexion";
  const error = h("p", { class: "error", role: "alert" });
  const button = h("button", { class: "btn main" }, "Se connecter");
  const secret = h("input", { name: "password", type: "password", autocomplete: "current-password", required: true });
  const eye = h("button", { type: "button", class: "square", "aria-label": "Afficher le mot de passe", "aria-pressed": "false", onclick: () => {
    const shown = secret.type === "password";
    secret.type = shown ? "text" : "password";
    eye.setAttribute("aria-pressed", String(shown));
    eye.replaceChildren(icon(shown ? "eye-off" : "eye"));
  } }, icon("eye"));
  const form = h("form", {
    class: "login",
    onsubmit: async (event) => {
      event.preventDefault();
      error.textContent = "";
      button.disabled = true;
      button.textContent = "Connexion";
      try {
        const { email, password } = Object.fromEntries(new FormData(form));
        await api("login", { method: "POST", body: { email, password } });
        await start();
      } catch (e) {
        error.textContent = e.message;
        secret.select();
      } finally {
        button.disabled = false;
        button.textContent = "Se connecter";
      }
    },
  },
  h("img", { src: "icon.svg", alt: "", width: 44, height: 44 }),
  h("div", {}, h("h1", {}, "Portfolio"), h("p", { class: "muted" }, "Connectez-vous pour gérer le site.")),
  h("label", {}, "Adresse email", h("input", { name: "email", type: "email", autocomplete: "username", required: true, autofocus: true })),
  h("label", {}, "Mot de passe", h("span", { class: "secret" }, secret, eye)),
  error, button);
  app.replaceChildren(h("main", { class: "door" }, form));
}

const skeleton = () => h("div", { class: "wait", role: "status", "aria-label": "Chargement" }, h("i", {}), h("i", {}), h("i", {}));

async function show({ keep = false } = {}) {
  const mine = ++turn;
  const [key, sub] = where();
  const [title, screen] = SCREENS[key];
  const name = key === "contenu" ? SECTIONS[sub][0] : title;
  document.title = `${name} | Portfolio`;
  const here = key === "contenu" ? `${key}/${sub}` : key;
  document.querySelectorAll(".side a[data-screen]").forEach((a) => {
    if (a.dataset.screen === here) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  document.querySelector(".side [aria-current]")?.scrollIntoView({ block: "nearest" });
  drawer(false);
  const main = document.querySelector("main");
  const editing = key === "cv" && !!sub;
  document.querySelector(".page").classList.toggle("editing", editing);
  if (!editing) await closeBuilder();
  const top = scrollY;
  if (!keep) main.replaceChildren(skeleton());
  try {
    const view = [await screen({ me, reload: () => show({ keep: true }), sub })].flat();
    if (mine !== turn) return;
    main.replaceChildren(...view);
    scrollTo(0, keep ? top : 0);
  } catch (e) {
    if (e.status === 401) return leave();
    if (mine !== turn) return;
    main.replaceChildren(h("h1", {}, name), h("p", { class: "error" }, e.message), h("button", { class: "btn", onclick: () => show() }, "Réessayer"));
  }
}

function drawer(open) {
  const side = document.querySelector(".side");
  if (!side) return;
  side.classList.toggle("open", open);
  side.inert = narrow.matches && !open;
  document.getElementById("menu").setAttribute("aria-expanded", String(open));
  document.querySelector(".veil").hidden = !open;
  if (open) side.querySelector("[aria-current], a").focus();
}

function leave() {
  me = null;
  forget();
  login();
}

async function logout() {
  await closeBuilder();
  if (store.dirty && !(await save())) return;
  try {
    await api("logout", { method: "POST" });
    leave();
  } catch (e) {
    toast(e.message, { bad: true });
  }
}

/** Le menu réduit à ses icônes ; le choix est gardé dans ce navigateur. */
function shrink(button) {
  const small = !document.documentElement.classList.contains("slim");
  document.documentElement.classList.toggle("slim", small);
  try { localStorage.setItem("menu", small ? "slim" : "full"); } catch { /* stockage refusé */ }
  paintShrink(button);
}
function paintShrink(button) {
  const small = document.documentElement.classList.contains("slim"), label = small ? "Agrandir le menu" : "Réduire le menu";
  button.replaceChildren(icon(small ? "panel-open" : "panel-close"), h("span", {}, label));
  button.setAttribute("aria-expanded", String(!small));
  button.title = label;
  document.querySelectorAll(".side nav a").forEach((a) => { if (small) a.title = a.textContent; else a.removeAttribute("title"); });
}

const PAGES = MENU.flatMap(([, entries]) => entries.map(([key, name, image]) => [key, name, image, key.startsWith("contenu/") ? SECTIONS[key.slice(8)][2] : ""]));
const find = () => search(PAGES, [
  { title: "Publier", more: "Mettre le brouillon en ligne", image: "upload", go: () => document.getElementById("publish").click() },
  { title: "Versions publiées", more: "Revenir à une version précédente", image: "history", go: () => history().catch((e) => toast(e.message, { bad: true })) },
  { title: "Voir le site", more: me.site, image: "external-link", go: () => window.open(me.site, "_blank", "noreferrer") },
]);

function theme() {
  const button = h("button", { type: "button", onclick: () => {
    const dark = document.documentElement.classList.toggle("dark");
    localStorage.setItem("theme", dark ? "dark" : "light");
    draw();
  } });
  const draw = () => {
    const dark = document.documentElement.classList.contains("dark");
    button.replaceChildren(icon(dark ? "sun" : "moon"), h("span", {}, dark ? "Thème clair" : "Thème sombre"));
    button.title = dark ? "Thème clair" : "Thème sombre";
  };
  draw();
  return button;
}

async function start() {
  try {
    me = await api("me");
    readFrom(me.site);
  } catch (e) {
    if (e.status !== 401) toast(e.message, { bad: true });
    return login();
  }
  const fold = h("button", { type: "button", class: "shrink", onclick: () => shrink(fold) });
  app.replaceChildren(
    h("aside", { class: "side" },
      h("a", { class: "brand", href: "#visites" }, h("img", { src: "icon.svg", alt: "", width: 24, height: 24 }), h("b", {}, "Portfolio"), h("span", {}, "admin")),
      h("button", { type: "button", class: "finder", "aria-label": "Rechercher", title: "Rechercher (Ctrl+K)", onclick: find }, icon("search"), h("span", {}, "Rechercher"), h("kbd", {}, "Ctrl K")),
      h("nav", { "aria-label": "Administration" }, MENU.map(([title, entries]) => h("div", {},
        title ? h("p", {}, title) : null,
        entries.map(([key, name, image]) => h("a", { href: "#" + key, "data-screen": key }, icon(image), h("span", {}, name)))))),
      h("footer", {}, theme(), fold, h("div", { class: "who" }, h("span", { title: me.email }, me.email),
        h("button", { type: "button", class: "square", "aria-label": "Se déconnecter", title: "Se déconnecter", onclick: logout }, icon("log-out"))))),
    h("div", { class: "veil", hidden: true, onclick: () => drawer(false) }),
    h("div", { class: "page" },
      h("header", { class: "top" },
        h("button", { type: "button", class: "square", id: "menu", "aria-label": "Ouvrir le menu", "aria-expanded": "false", onclick: () => drawer(true) }, icon("menu")),
        h("span", { id: "save-state", role: "status" }),
        h("div", { class: "ends" },
          h("button", { type: "button", class: "btn small ghost", "aria-label": "Versions publiées", onclick: () => history().catch((e) => toast(e.message, { bad: true })) }, icon("history"), h("span", {}, "Versions")),
          h("a", { class: "btn small ghost", href: me.site, target: "_blank", rel: "noreferrer", "aria-label": "Voir le site" }, icon("external-link"), h("span", {}, "Voir le site")),
          h("button", { type: "button", class: "btn small main", id: "publish", disabled: true, onclick: publish }, "Publier"))),
      h("main", {})));
  drawer(false);
  paintShrink(fold);
  paint();
  if (where()[0] !== "contenu") load().catch(() => {});
  await show();
}

listen(async () => {
  if (where()[0] === "contenu") await show({ keep: true });
  else await load().catch((e) => toast(e.message, { bad: true }));
});
window.addEventListener("hashchange", () => { if (me) show(); });
window.addEventListener("keydown", (event) => {
  if (!me || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k") return;
  event.preventDefault();
  find();
});
window.addEventListener("keydown", (event) => { if (event.key === "Escape" && document.querySelector(".side.open")) { drawer(false); document.getElementById("menu").focus(); } });
narrow.addEventListener("change", () => drawer(false));
start();
