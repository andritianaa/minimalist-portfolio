import { api, ask, empty, h, openDialog, pageHead, toast } from "../dom.js";
import { icon } from "../icons.js";
import { frenchName } from "../languages.js";
import { load, store, when } from "../store.js";
import { builder, closeBuilder, engine } from "./builder.js";
import { field, pick, tool } from "./parts.js";
import { emptyResume, letterFrom, resumeFrom } from "./portfolio.js";

export const create = async (name, lang, data) => (await api("resumes", { method: "POST", body: { name, lang, data } })).id;

export async function resumes({ me, reload, sub }) {
  if (/^\d+$/.test(sub ?? "")) return builder({ id: sub, site: me.site, leave: () => { location.hash = "#cv"; } });
  await closeBuilder();
  const [rows] = await Promise.all([api("resumes"), load()]);
  const open = (id) => { location.hash = "#cv/" + id; };
  const act = (work) => work().catch((e) => toast(e.message, { bad: true }));
  const copy = (r) => act(async () => { const { data } = await api("resumes/" + r.id); await create(`${r.name.slice(0, 110)} (copie)`, r.lang, data); reload(); });
  const remove = (r) => act(async () => {
    if (!(await ask({ title: "Supprimer ce document ?", text: `« ${r.name} » sera effacé pour de bon. Le CV déjà mis sur le site y reste.`, yes: "Supprimer", bad: true }))) return;
    await api("resumes/" + r.id, { method: "DELETE" });
    reload();
  });
  return [
    pageHead("CV et lettres", "Écrivez votre CV ici, à partir du portfolio, puis mettez-le sur le site ou téléchargez-le.", h("button", { type: "button", class: "btn main small", onclick: () => fresh(open) }, icon("plus"), "Nouveau document")),
    rows.length ? h("ul", { class: "cv-rows cv-docs" }, rows.map((r) => h("li", {}, icon("file-text"), h("button", { type: "button", class: "cv-open", onclick: () => open(r.id) }, h("b", {}, r.name), h("small", {}, `${frenchName(r.lang)} · modifié le ${when(r.updated)}`)),
      tool("copy", "Dupliquer", () => copy(r)), tool("trash-2", "Supprimer", () => remove(r)))))
      : empty("Aucun document. Le premier se remplit tout seul avec votre portfolio."),
  ];
}

function fresh(open) {
  const { data } = store, codes = data.display.languages;
  const name = h("input", { required: true, maxlength: 120, value: "CV " + data[data.display.defaultLanguage].hero.name });
  const lang = pick(data.display.defaultLanguage, codes.map((c) => [c, frenchName(c)]), () => {});
  const from = pick("portfolio", [["portfolio", "Un CV rempli avec le portfolio"], ["letter", "Une lettre de motivation"], ["empty", "Un CV vide"], ["file", "Un fichier JSON de Reactive Resume"]], (v) => { file.hidden = v !== "file"; });
  const pickJson = h("input", { type: "file", accept: "application/json,.json" }), file = field("Fichier", pickJson, { wide: true });
  file.hidden = true;
  const go = h("button", { class: "btn main" }, "Créer");
  const form = h("form", { class: "stack", onsubmit: async (event) => {
    event.preventDefault();
    go.disabled = true;
    try {
      const E = await engine(), address = document.querySelector(".top a[href]").href.replace(/\/$/, "");
      const made = from.value === "portfolio" ? resumeFrom(E, data, lang.value, address) : from.value === "letter" ? letterFrom(E, data, lang.value, address) : from.value === "empty" ? emptyResume(E, lang.value) : await read(E, pickJson.files[0]);
      const id = await create(name.value, lang.value, made);
      dialog.close();
      open(id);
    } catch (e) { toast(e.message, { bad: true }); go.disabled = false; }
  } }, field("Contenu de départ", from, { wide: true }), file, field("Nom", name, { wide: true }), field("Langue", lang, { wide: true }), h("div", { class: "ends" }, go));
  const dialog = h("dialog", { class: "ask", "aria-label": "Nouveau document" }, h("header", { class: "bar" }, h("h2", {}, "Nouveau document"), tool("x", "Fermer", () => dialog.close())), form);
  openDialog(dialog);
}

async function read(E, file) {
  if (!file) throw new Error("Choisissez un fichier.");
  try { return E.parseResumeData(JSON.parse(await file.text())); } catch { throw new Error("Ce fichier n'est pas un CV de Reactive Resume."); }
}
