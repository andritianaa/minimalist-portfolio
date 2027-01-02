import { ask, h, pageHead, toast } from "./dom.js";
import { LANGUAGES, frenchName, labelsOf, ownName } from "./languages.js";
import { icon } from "./icons.js";
import { FILES, SHARED, WORDS } from "./sections.js";
import { changed, load, store } from "./store.js";

const PARTS = {
  landscape: ["Relief GitHub", "Vos contributions dessinées dans l'ouverture"], about: ["Présentation", "Qui vous êtes"],
  projects: ["Projets", "Aussi dans le menu"], strengths: ["Points forts", "Vos trois savoir-faire"],
  craft: ["L'IA et moi", "« J'ai appris à coder sans IA »"], journey: ["Parcours", "Aussi dans le menu"],
  stack: ["Outils", "Technologies et langues parlées"], community: ["Communautés", "Vos engagements"], posts: ["Publications", "Vos publications LinkedIn"],
};

// Une nouvelle langue part avec les images, les liens et les dates déjà là. Ses
// textes sont vides : le site montre ceux de la langue par défaut en attendant.
function start(value, key) {
  if (Array.isArray(value)) return WORDS.has(key) ? [...value] : value.map((x) => start(x));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, x]) => [k, start(x, k)]));
  return typeof value !== "string" || SHARED.has(key) || FILES.has(key) ? value : "";
}

const choice = (name, legend, options, holder, key, after) => h("fieldset", { class: "choices" }, h("legend", {}, legend), options.map(([value, label, text]) =>
  h("label", { class: "choice" }, h("input", { type: "radio", name, checked: holder[key] === value, onchange: () => { holder[key] = value; changed(); after?.(); } }),
    h("span", {}, h("b", {}, label), h("small", {}, text)))));

export async function display({ reload }) {
  await load();
  const { data } = store, d = data.display;
  const done = () => { changed(); reload(); };

  const rows = h("ul", { class: "rows" }, d.languages.map((code, i) => h("li", {},
    h("div", { class: "grow" }, h("b", {}, ownName(code)), h("small", {}, frenchName(code))),
    code === d.defaultLanguage ? h("span", { class: "chip on" }, "Par défaut")
      : h("button", { type: "button", class: "btn small", onclick: () => { d.defaultLanguage = code; done(); } }, "Mettre par défaut"),
    h("button", { type: "button", class: "square", "aria-label": `Monter ${frenchName(code)}`, title: "Monter", disabled: i === 0, onclick: () => { d.languages.splice(i - 1, 0, d.languages.splice(i, 1)[0]); done(); } }, icon("arrow-up")),
    h("button", { type: "button", class: "square bad", "aria-label": `Retirer ${frenchName(code)}`, title: code === d.defaultLanguage ? "La langue par défaut ne se retire pas" : "Retirer", disabled: code === d.defaultLanguage, onclick: async () => {
      if (!(await ask({ title: `Retirer ${frenchName(code).toLowerCase()} ?`, text: "Le site ne sera plus lisible dans cette langue. Vos textes sont gardés : ils reviennent si vous la remettez.", yes: "Retirer", bad: true }))) return;
      d.languages.splice(d.languages.indexOf(code), 1);
      done();
    } }, icon("x")))));
  const add = h("select", { "aria-label": "Ajouter une langue", onchange: () => {
    const code = add.value;
    if (!code) return;
    const fresh = !data[code];
    if (fresh) data[code] = { ...start(data[d.defaultLanguage]), labels: labelsOf(code) };
    d.languages.push(code);
    done();
    toast(fresh ? `${frenchName(code)} : le menu et les boutons sont traduits, le reste est à écrire.` : `${frenchName(code)} est de retour avec ses textes.`);
  } }, h("option", { value: "" }, "Ajouter une langue"), LANGUAGES.filter(([c]) => !d.languages.includes(c)).map(([c, french, own]) => h("option", { value: c }, `${french} (${own})`)));

  const first = choice("first", "Au premier passage", [["system", "Comme l'appareil", "Le réglage du visiteur décide"], ["light", "Clair", "Puis le choix du visiteur"], ["dark", "Sombre", "Puis le choix du visiteur"]], d, "defaultTheme");
  const sync = () => { first.hidden = d.themes !== "both"; };
  sync();
  return [
    pageHead("Affichage", "Les langues, le thème et les parties du site."),
    h("div", { class: "editor" },
      h("section", { class: "part" }, h("h2", {}, "Langues"),
        h("p", { class: "muted" }, "Le visiteur lit le site dans la langue de son navigateur. Si elle n'est pas dans la liste, il le lit dans la langue par défaut."),
        h("div", { class: "card" }, rows, d.languages.length < LANGUAGES.length ? add : null)),
      h("section", { class: "part" }, h("h2", {}, "Thème"), h("div", { class: "card" },
        choice("themes", "Thèmes proposés", [["both", "Clair et sombre", "Avec un bouton pour changer"], ["light", "Clair seulement", "Sans bouton"], ["dark", "Sombre seulement", "Sans bouton"]], d, "themes", sync), first)),
      h("section", { class: "part" }, h("h2", {}, "Parties du site"),
        h("p", { class: "muted" }, "Une partie cachée garde son contenu. L'ouverture et le contact restent toujours visibles."),
        h("div", { class: "card switches" }, Object.entries(PARTS).map(([key, [title, text]]) => h("label", { class: "switch" },
          h("input", { type: "checkbox", role: "switch", checked: d.sections[key], onchange: (e) => { d.sections[key] = e.target.checked; changed(); } }),
          h("span", {}, h("b", {}, title), h("small", {}, text))))))),
  ];
}
