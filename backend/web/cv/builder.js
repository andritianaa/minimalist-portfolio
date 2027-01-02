import { api, h, toast } from "../dom.js";
import { icon } from "../icons.js";
import { check } from "./check.js";
import { design } from "./design.js";
import { sectionOf } from "./model.js";
import { share } from "./share.js";
import { write } from "./write.js";

const MODES = [["write", "Contenu", write], ["design", "Design", design], ["check", "Vérifier", check], ["share", "Exporter", share]];
let open = null;

export const engine = () => import("../engine/index.js");

/** Ferme l'éditeur ouvert, après avoir enregistré ce qui reste. */
export async function closeBuilder() {
  const b = open;
  open = null;
  if (!b) return;
  b.stop();
  await b.save();
}

/** Dessine les documents dans un fil à part, un seul à la fois ; l'aperçu passe devant les vignettes. */
function painter(E) {
  const worker = new Worker(E.WORKER, { type: "module" });
  const waiting = [];
  let busy = null, turn = 0;
  const next = () => {
    if (busy || !waiting.length) return;
    waiting.sort((a, b) => a.rank - b.rank);
    busy = waiting.shift();
    worker.postMessage({ id: busy.id, ...busy.job });
  };
  worker.onmessage = ({ data }) => {
    const done = busy;
    busy = null;
    if (data.error) done.no(new Error(data.error)); else done.yes(data);
    next();
  };
  worker.onerror = (e) => { busy?.no(new Error(e.message || "Le moteur n'a pas pu démarrer.")); busy = null; next(); };
  return {
    draw: (job, rank = 0) => new Promise((yes, no) => { waiting.push({ id: ++turn, job, rank, yes, no }); next(); }),
    clear: (rank) => { for (let i = waiting.length - 1; i >= 0; i--) if (waiting[i].rank === rank) waiting.splice(i, 1)[0].no(new Error("remplacé")); },
    stop: () => worker.terminate(),
  };
}

/** Une page du PDF sur un canevas, à la largeur demandée. */
export async function pageCanvas(file, number, width) {
  const page = await file.getPage(number), base = page.getViewport({ scale: 1 });
  const view = page.getViewport({ scale: (width * Math.min(devicePixelRatio || 1, 2)) / base.width });
  const canvas = h("canvas", { width: Math.round(view.width), height: Math.round(view.height) });
  await page.render({ canvas, viewport: view }).promise;
  return canvas;
}

export async function builder({ id, leave, site }) {
  await closeBuilder();
  const [E, doc] = await Promise.all([engine(), api("resumes/" + id)]);
  E.GlobalWorkerOptions.workerSrc = E.PAGES;
  const paint = painter(E);
  const b = {
    E, site, id: doc.id, name: doc.name, lang: doc.lang, revision: doc.revision, data: E.parseResumeData(doc.data),
    mode: "write", at: null, category: null, pages: 1, map: null, lost: [], zoom: 1,
  };
  open = b;

  // --- Enregistrement et retour en arrière
  const undo = [], redo = [];
  let last = JSON.stringify(b.data), key = "", keyAt = 0, dirty = false, timer, saving = Promise.resolve();
  const state = h("small", { role: "status" }, "Enregistré");
  const undoButton = h("button", { type: "button", class: "square", "aria-label": "Annuler", title: "Annuler (Ctrl+Z)", onclick: () => travel(undo, redo) }, icon("undo"));
  const redoButton = h("button", { type: "button", class: "square", "aria-label": "Rétablir", title: "Rétablir (Ctrl+Maj+Z)", onclick: () => travel(redo, undo) }, icon("redo"));
  const buttons = () => { undoButton.disabled = !undo.length; redoButton.disabled = !redo.length; };
  const later = () => {
    dirty = true;
    state.textContent = "Modifications en cours";
    clearTimeout(timer);
    timer = setTimeout(() => b.save(), 900);
  };
  /** Change le document. La même clé à la suite ne fait qu'un retour en arrière. */
  b.change = (act, { as = "", redraw = false } = {}) => {
    act(b.data);
    const now = JSON.stringify(b.data);
    if (now === last) return;
    if (!as || as !== key || Date.now() - keyAt > 1500) { undo.push(last); if (undo.length > 100) undo.shift(); }
    key = as; keyAt = Date.now(); redo.length = 0; last = now;
    buttons(); later(); preview();
    if (redraw) b.draw();
  };
  const travel = (from, to) => {
    if (!from.length) return;
    to.push(last);
    last = from.pop();
    b.data = JSON.parse(last);
    key = "";
    buttons(); later(); preview(); b.draw();
  };
  b.rename = (name) => { if (name.trim()) { b.name = name.trim(); later(); } };
  b.save = () => {
    clearTimeout(timer);
    saving = saving.then(async () => {
      if (!dirty) return true;
      dirty = false;
      state.textContent = "Enregistrement";
      try {
        b.revision = (await api("resumes/" + b.id, { method: "PUT", body: { name: b.name, lang: b.lang, data: b.data, revision: b.revision } })).revision;
        if (!dirty) state.textContent = "Enregistré";
        return true;
      } catch (e) {
        dirty = true;
        state.textContent = "Non enregistré";
        toast(e.message, { bad: true, ...(e.status === 409 ? { label: "Recharger", act: () => { dirty = false; location.reload(); } } : { label: "Réessayer", act: () => b.save() }) });
        return false;
      }
    });
    return saving;
  };

  // --- Aperçu
  const sheets = h("div", { class: "cv-sheets" }), info = h("p", { class: "cv-info", role: "status" }, "Préparation de l'aperçu"), stage = h("div", { class: "cv-stage", tabindex: "0", "aria-label": "Aperçu du document" }, info, sheets);
  let soon, file = null, drawn = 0;
  const landed = [];
  const preview = () => { clearTimeout(soon); soon = setTimeout(render, 160); };
  const render = async () => {
    const mine = ++drawn;
    paint.clear(0);
    try {
      const r = await paint.draw({ data: b.data, preview: true });
      if (mine !== drawn || open !== b) return;
      file?.loadingTask.destroy();
      file = await E.getDocument({ data: r.pdf, isEvalSupported: false }).promise;
      Object.assign(b, { map: r.map, lost: r.lost, pages: file.numPages });
      await sheet(mine);
      landed.splice(0).forEach((go) => go());
      if (b.mode === "check") b.draw();
    } catch (e) {
      if (e.message !== "remplacé" && mine === drawn) info.textContent = "L'aperçu n'a pas pu se dessiner : " + e.message;
    }
  };
  /** Attend le prochain aperçu, pour mesurer le nombre de pages. */
  b.rendered = () => new Promise((yes) => { landed.push(yes); setTimeout(yes, 8000); });
  const sheet = async (mine) => {
    const fit = Math.min(820, stage.clientWidth - 48), width = Math.max(240, fit * b.zoom);
    const canvases = await Promise.all(Array.from({ length: file.numPages }, (_, i) => pageCanvas(file, i + 1, width)));
    if (mine !== drawn) return;
    const format = { a4: "A4", letter: "Lettre US", "free-form": "Libre" }[b.data.metadata.page.format];
    info.textContent = `${file.numPages} page${file.numPages > 1 ? "s" : ""} · ${format} · ${Math.round(b.zoom * 100)} %`;
    sheets.replaceChildren(...canvases.map((canvas, page) => {
      const size = b.map?.pages[page], box = h("div", { class: "cv-page" }, canvas);
      box.style.width = width + "px";
      for (const n of size ? b.map.nodes : []) {
        if (n.page !== page || n.kind === "item") continue;
        const target = n.kind === "header" ? "basics" : n.sectionId;
        const name = target === "basics" ? "Identité" : E.getResumeSectionTitle(b.data, target);
        const spot = h("button", { type: "button", class: "cv-spot", "data-target": target, "aria-label": "Modifier : " + name, onclick: () => b.go(target) }, h("span", {}, name));
        Object.assign(spot.style, { left: (n.x / size.width) * 100 + "%", top: (n.y / size.height) * 100 + "%", width: (n.width / size.width) * 100 + "%", height: (n.height / size.height) * 100 + "%" });
        box.append(spot);
      }
      return box;
    }));
    light();
  };
  const light = () => sheets.querySelectorAll(".cv-spot").forEach((s) => s.classList.toggle("on", b.mode === "write" && s.dataset.target === b.at));
  const zoom = (z) => { b.zoom = Math.min(2.5, Math.max(0.4, z)); if (file) sheet(drawn); };

  // --- Panneau
  const panel = h("section", { class: "cv-panel" });
  const tabs = h("div", { class: "seg", role: "group", "aria-label": "Étapes" }, MODES.map(([mode, label]) => h("button", { type: "button", "data-mode": mode, onclick: () => { b.mode = mode; b.at = null; b.category = null; b.draw(true); } }, label)));
  b.draw = (top = false) => {
    const y = panel.scrollTop;
    for (const t of tabs.children) t.setAttribute("aria-pressed", String(t.dataset.mode === b.mode));
    panel.replaceChildren(...[MODES.find(([mode]) => mode === b.mode)[2](b)].flat(3).filter(Boolean));
    panel.classList.toggle("wide", b.mode === "design" && b.category === "template");
    panel.scrollTop = top ? 0 : y;
    light();
  };
  b.go = (target) => {
    if (target !== "basics" && !sectionOf(b.data, target)) return;
    b.mode = "write";
    b.at = target;
    b.draw(true);
    root.classList.remove("seeing");
  };
  b.print = (job, rank) => paint.draw(job, rank);
  b.stopThumbs = () => paint.clear(9);
  /** Le PDF définitif, avec toutes les réparations d'export. */
  b.pdf = async () => (await paint.draw({ data: b.data, preview: false })).pdf;

  const name = h("input", { class: "cv-name", value: b.name, maxlength: 120, "aria-label": "Nom du document", onchange: (e) => { b.rename(e.target.value); e.target.value = b.name; } });
  const root = h("div", { class: "cv" },
    h("header", { class: "cv-top" },
      h("button", { type: "button", class: "square", "aria-label": "Retour aux documents", title: "Retour", onclick: leave }, icon("arrow-left")),
      h("div", { class: "cv-title" }, name, state), tabs,
      h("div", { class: "ends" }, undoButton, redoButton,
        h("button", { type: "button", class: "btn small cv-see", onclick: () => { root.classList.toggle("seeing"); if (file) sheet(drawn); } }, icon("eye"), "Aperçu"),
        h("button", { type: "button", class: "btn small main", onclick: (e) => download(b, e.currentTarget) }, icon("download"), h("span", {}, "PDF")))),
    panel,
    h("div", { class: "cv-view" }, stage, h("div", { class: "cv-zoom" },
      h("button", { type: "button", class: "square", "aria-label": "Réduire", onclick: () => zoom(b.zoom - 0.1) }, icon("minus")),
      h("button", { type: "button", class: "btn small ghost", onclick: () => zoom(1) }, "Ajuster"),
      h("button", { type: "button", class: "square", "aria-label": "Agrandir", onclick: () => zoom(b.zoom + 0.1) }, icon("plus")))));

  const keys = (event) => {
    if (!(event.ctrlKey || event.metaKey)) return;
    const k = event.key.toLowerCase();
    if (k === "s") { event.preventDefault(); event.stopImmediatePropagation(); b.save(); }
    if (k === "z" && !event.target.isContentEditable) { event.preventDefault(); event.shiftKey ? travel(redo, undo) : travel(undo, redo); }
  };
  const guard = (event) => { if (dirty) event.preventDefault(); };
  let width = 0;
  const watch = new ResizeObserver(() => { if (file && Math.abs(stage.clientWidth - width) > 8) { width = stage.clientWidth; sheet(drawn); } });
  watch.observe(stage);
  addEventListener("keydown", keys, true);
  addEventListener("beforeunload", guard);
  b.stop = () => {
    removeEventListener("keydown", keys, true);
    removeEventListener("beforeunload", guard);
    watch.disconnect();
    clearTimeout(soon);
    paint.stop();
    file?.loadingTask.destroy();
  };
  buttons();
  b.draw(true);
  preview();
  return root;
}

export const fileName = (b) => b.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "") || "CV";

export function saveFile(blob, name) {
  const url = URL.createObjectURL(blob);
  h("a", { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export async function download(b, button) {
  button.disabled = true;
  try {
    saveFile(new Blob([await b.pdf()], { type: "application/pdf" }), fileName(b) + ".pdf");
  } catch (e) {
    toast("Le PDF n'a pas pu se créer : " + e.message, { bad: true });
  }
  button.disabled = false;
}
