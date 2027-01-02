import { api, ask, empty, h, number, pageHead, toast } from "./dom.js";
import { icon } from "./icons.js";
import { KINDS, about, country, language, moment } from "./stats.js";

const STRONG = ["cv", "whatsapp", "email", "project"];
const nameOf = (v) => v.name || "Visiteur " + v.id;
const origin = (r) => r.referrer || "Accès direct";
const clock = (at) => new Date(at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

function lasting(seconds) {
  if (seconds < 60) return `${Math.max(0, Math.round(seconds))} s`;
  const minutes = Math.round(seconds / 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")}`;
}

function gap(from, to) {
  const hours = (new Date(to) - new Date(from)) / 36e5;
  if (hours < 1) return "Revenu moins d'une heure après";
  if (hours < 24) return `Revenu ${Math.round(hours)} h après`;
  const days = Math.round(hours / 24);
  return `Revenu ${number(days)} ${days > 1 ? "jours" : "jour"} après`;
}

const chips = (kinds, also) => h("span", { class: "chips" }, [...STRONG, ...(also && !STRONG.includes(also) ? [also] : [])].filter((k) => kinds.includes(k)).map((k) => h("span", { class: "chip" }, KINDS[k])));

function line(v) {
  return h("tr", {},
    h("td", {}, h("a", { href: "#visiteurs/" + v.id }, nameOf(v))), h("td", {}, number(v.visits)), h("td", {}, moment(v.lastAt)),
    h("td", {}, lasting(v.seconds)), h("td", {}, country(v.country)), h("td", {}, origin(v)), h("td", {}, `${v.device}, ${v.browser}`),
    h("td", {}, chips(v.kinds, chosen.action)));
}

const PAGE = 50;
const DAY = 864e5;
const strong = (v) => STRONG.filter((k) => v.kinds.includes(k)).length;

// Le premier clic sur une colonne la trie dans le sens le plus utile : les
// nombres et les dates du plus grand au plus petit, les mots de A à Z.
const COLUMNS = [
  ["name", "Visiteur", nameOf], ["visits", "Visites", (v) => v.visits], ["lastAt", "Dernière venue", (v) => Date.parse(v.lastAt)],
  ["seconds", "Temps passé", (v) => v.seconds], ["country", "Pays", (v) => country(v.country)], ["origin", "Venu de", origin],
  ["device", "Appareil", (v) => `${v.device}, ${v.browser}`], ["actions", "Actions fortes", strong],
];
// Une liste tirée des visiteurs eux-mêmes, ou des paliers fixes.
const FILTERS = [
  ["country", "Pays", "Tous", (v) => country(v.country)],
  ["device", "Appareil", "Tous", (v) => v.device],
  ["browser", "Navigateur", "Tous", (v) => v.browser],
  ["system", "Système", "Tous", (v) => v.system],
  ["origin", "Venu de", "Toutes", origin],
  ["action", "Action faite", "Toutes", null, [...STRONG, ...Object.keys(KINDS).filter((k) => k !== "view" && !STRONG.includes(k))].map((k) => [k, KINDS[k]]), (v, k) => v.kinds.includes(k)],
  ["visits", "Nombre de visites", "Peu importe", null, [["1", "Une seule"], ["2", "2 ou plus"], ["5", "5 ou plus"], ["10", "10 ou plus"]], (v, n) => (n === "1" ? v.visits === 1 : v.visits >= Number(n))],
  ["last", "Dernière venue", "Peu importe", null, [["1", "Dernières 24 heures"], ["7", "7 derniers jours"], ["30", "30 derniers jours"], ["90", "90 derniers jours"]], (v, n) => Date.now() - Date.parse(v.lastAt) <= n * DAY],
  ["time", "Temps passé", "Plus de 0 s", null, [["all", "Tous, même 0 s"], ["30", "30 secondes ou plus"], ["60", "1 minute ou plus"], ["300", "5 minutes ou plus"], ["900", "15 minutes ou plus"]], (v, n) => n === "all" || v.seconds >= Number(n)],
];
const words = new Intl.Collator("fr", { numeric: true, sensitivity: "base" });
const plain = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

// Gardés tant que la page est ouverte : on retrouve sa liste en revenant d'une fiche.
let chosen = {};
let sort = { key: "lastAt", down: true };
let unfolded = false;

// Une visite de 0 s n'a rien lu : cachée, sauf si on la demande.
const fleeting = (v) => !chosen.time && v.seconds < 1;

function pick(all) {
  const search = plain(chosen.search ?? "").trim();
  const value = COLUMNS.find(([key]) => key === sort.key)[2];
  return all
    .filter((v) => (!search || plain(nameOf(v)).includes(search))
      && FILTERS.every(([key, , , read, , test]) => !chosen[key] || (read ? read(v) === chosen[key] : test(v, chosen[key]))))
    .map((v) => [value(v), v])
    .sort(([a, x], [b, y]) => (typeof a === "number" ? a - b : words.compare(a, b)) * (sort.down ? -1 : 1) || Date.parse(y.lastAt) - Date.parse(x.lastAt))
    .map(([, v]) => v);
}

async function list() {
  const { visitors: all, more: cut } = await api("visitors");
  const head = pageHead("Visiteurs", "Chaque navigateur est une personne. Donnez-lui un nom pour la reconnaître.");
  if (!all.length) return [head, empty("Les visiteurs apparaîtront ici.")];

  let shown = PAGE;
  const body = h("tbody", {});
  const count = h("p", { class: "muted", role: "status" });
  const none = empty("Aucun visiteur ne correspond à ces filtres.");
  const more = h("button", { type: "button", class: "btn", onclick: () => { shown += PAGE; draw(); } }, "Voir la suite");
  const clear = h("button", { type: "button", class: "btn small", onclick: () => { chosen = {}; fill(); change(); } }, icon("x"), "Effacer les filtres");

  const search = h("input", { type: "search", placeholder: "Nom ou numéro", oninput: () => { chosen.search = search.value; change(); } });
  const selects = FILTERS.map(([key, label, any, read, steps]) => {
    const found = read ? [...new Set([...all.map(read), ...(chosen[key] ? [chosen[key]] : [])])].sort(words.compare).map((x) => [x, x]) : steps;
    const select = h("select", { onchange: () => { chosen[key] = select.value; change(); } }, h("option", { value: "" }, any), found.map(([value, text]) => h("option", { value }, text)));
    return [key, label, select];
  });
  const fill = () => {
    search.value = chosen.search ?? "";
    selects.forEach(([key, , select]) => { select.value = chosen[key] ?? ""; });
  };

  const heads = COLUMNS.map(([key, label, value]) => {
    const mark = h("span", { class: "way" });
    const th = h("th", {}, h("button", { type: "button", class: "sort", onclick: () => {
      sort = sort.key === key ? { key, down: !sort.down } : { key, down: typeof value(all[0]) === "number" };
      change();
    } }, label, mark));
    return [key, th, mark];
  });

  const panel = h("div", { class: "filters", id: "filters" }, h("label", {}, "Visiteur", search), selects.map(([, label, select]) => h("label", {}, label, select)));
  const fold = h("button", { type: "button", class: "btn small fold", "aria-controls": "filters", onclick: () => { unfolded = !unfolded; draw(); } });
  const table = h("div", { class: "scroll" }, h("table", {}, h("thead", {}, h("tr", {}, heads.map(([, th]) => th))), body));

  function draw() {
    const matching = pick(all);
    const found = matching.filter((v) => !fleeting(v));
    const gone = matching.length - found.length;
    const active = Object.values(chosen).filter((x) => x?.trim()).length;
    body.replaceChildren(...found.slice(0, shown).map(line));
    count.textContent = active ? `${number(found.length)} sur ${number(all.length)} visiteurs` : `${number(found.length)} ${found.length > 1 ? "visiteurs" : "visiteur"}`;
    if (gone) count.textContent += `, ${number(gone)} à 0 s ${gone > 1 ? "cachés" : "caché"}`;
    if (cut) count.textContent += " (les plus récents, les autres ne sont pas chargés)";
    table.hidden = !found.length;
    none.hidden = found.length > 0;
    more.hidden = found.length <= shown;
    clear.hidden = !active;
    panel.classList.toggle("open", unfolded);
    fold.setAttribute("aria-expanded", String(unfolded));
    fold.textContent = active ? `Filtres (${active})` : "Filtres";
    selects.forEach(([key, , select]) => select.classList.toggle("on", Boolean(chosen[key])));
    heads.forEach(([key, th, mark]) => {
      const on = key === sort.key;
      if (on) th.setAttribute("aria-sort", sort.down ? "descending" : "ascending");
      else th.removeAttribute("aria-sort");
      mark.replaceChildren(icon(on && !sort.down ? "arrow-up" : "arrow-down"));
    });
  }
  function change() { shown = PAGE; draw(); }

  fill();
  draw();
  return [head, h("section", { class: "card wide people" }, panel, h("div", { class: "row" }, count, h("div", { class: "ends" }, fold, clear)), table, none), more];
}

function visit(v, older, open) {
  const facts = [language(v.lang), country(v.country), origin(v), `${v.device}, ${v.browser}, ${v.system}`, lasting((new Date(v.lastAt) - new Date(v.startedAt)) / 1000)];
  return h("details", { class: "item", open },
    h("summary", {}, h("span", { class: "name" }, `Visite ${v.number}, ${moment(v.startedAt)}`),
      h("small", {}, older ? gap(older.lastAt, v.startedAt) : v.number === 1 ? "Première visite" : ""),
      chips(v.actions.map((a) => a.kind))),
    h("div", { class: "body" }, h("p", { class: "muted" }, facts.filter(Boolean).join(" · ")),
      h("ol", { class: "steps" }, v.actions.map((a) => h("li", { class: STRONG.includes(a.kind) ? "strong" : null },
        h("time", {}, clock(a.at)), h("span", {}, a.kind === "view" ? "Page ouverte" : KINDS[a.kind] ?? a.kind), h("b", {}, a.kind === "view" ? "" : about(a)))))));
}

async function one(id, { reload }) {
  const { visitor: v, visits } = await api("visitors/" + id);
  const name = h("input", { value: v.name, placeholder: "Par exemple : recruteur vu sur LinkedIn", maxlength: 60, id: "visitor-name" });
  const save = async (event) => {
    event.preventDefault();
    try { await api("visitors/" + id, { method: "PUT", body: { name: name.value } }); toast("Nom enregistré"); reload(); } catch (e) { toast(e.message, { bad: true }); }
  };
  const remove = async () => {
    if (!(await ask({ title: `Effacer ${nameOf(v)} ?`, text: `Ses ${number(v.visits)} ${v.visits > 1 ? "visites partent" : "visite part"} avec. C'est définitif.`, yes: "Effacer", bad: true }))) return;
    try { await api("visitors/" + id, { method: "DELETE" }); location.hash = "visiteurs"; toast("Visiteur effacé"); } catch (e) { toast(e.message, { bad: true }); }
  };
  const fact = (label, value) => h("div", { class: "tile" }, h("span", {}, label), h("strong", { class: "short" }, value));
  return [
    h("a", { class: "back", href: "#visiteurs" }, "Tous les visiteurs"),
    pageHead(nameOf(v), `Vu la dernière fois le ${moment(v.lastAt)}`, h("button", { type: "button", class: "btn small bad", onclick: remove }, icon("trash-2"), "Effacer")),
    h("div", { class: "tiles" }, fact("Visites", number(v.visits)), fact("Temps passé", lasting(v.seconds)),
      fact("Première venue", moment(v.firstAt)), fact("Dernière venue", moment(v.lastAt)), fact("Arrivé la première fois de", origin(v))),
    h("form", { class: "card row", onsubmit: save }, h("label", { for: "visitor-name", class: "grow" }, "Nom, pour le reconnaître", name), h("button", { class: "btn main" }, "Enregistrer")),
    h("div", { class: "list" }, visits.map((x, i) => visit(x, visits[i + 1], i < 3))),
  ];
}

export function visitors(context) {
  const id = location.hash.split("/")[1];
  return /^\d+$/.test(id ?? "") ? one(id, context) : list();
}
