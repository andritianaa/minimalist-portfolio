import { api, ask, empty, h, openDialog, pageHead, toast } from "./dom.js";
import { icon } from "./icons.js";

// Les images livrées avec le site se lisent à son adresse.
let site = "";
export const readFrom = (address) => { site = address; };
const IMAGES = "image/jpeg,image/png,image/webp";

export function preview(path) {
  if (!path) return h("i", {});
  if (path.endsWith(".pdf")) return h("span", { class: "doc" }, icon("file-text"), path.split("/").at(-1));
  const src = path.startsWith("/") && !path.startsWith("/media/") ? site + path : path;
  return h("img", { src, alt: "", loading: "lazy", draggable: "false" });
}

const size = (n) => n > 1e6 ? `${(n / 1e6).toFixed(1).replace(".", ",")} Mo` : `${Math.ceil(n / 1000)} Ko`;

/** Envoie un fichier et rend sa ligne, ou null après avoir dit pourquoi. */
export async function send(file) {
  const form = new FormData();
  form.append("file", file);
  try {
    const row = await api("media", { method: "POST", form });
    toast(`${row.name} est ajouté.`);
    return row;
  } catch (e) {
    toast(`${file.name} : ${e.message}`, { bad: true });
    return null;
  }
}

async function upload(files, done) {
  let last = null;
  for (const file of files) last = (await send(file)) ?? last;
  if (last) done(last);
}

const uploader = (accept, multiple, done) => h("label", { class: "btn main small" }, icon("upload"), "Ajouter un fichier",
  h("input", { type: "file", class: "hidden", accept, multiple, onchange: (e) => upload([...e.target.files], done) }));

/** Ouvre la bibliothèque et rend le chemin du fichier choisi, ou null. */
export async function pickFile(kind) {
  let rows;
  try { rows = await api("media"); } catch (e) { toast(e.message, { bad: true }); return null; }
  return new Promise((resolve) => {
    let chosen = null;
    const choose = (row) => { chosen = `/media/${row.file}`; dialog.close(); };
    const list = rows.filter((r) => r.mime.startsWith(kind));
    const dialog = h("dialog", { class: "panel wide", "aria-labelledby": "pick-title" },
      h("header", { class: "bar" }, h("h2", { id: "pick-title" }, "Choisir un fichier"), h("div", { class: "ends" },
        uploader(kind === "image/" ? IMAGES : kind, false, choose),
        h("button", { type: "button", class: "square", "aria-label": "Fermer", onclick: () => dialog.close() }, icon("x")))),
      list.length ? h("div", { class: "grid" }, list.map((r) => h("button", { type: "button", class: "pick", onclick: () => choose(r) }, preview(`/media/${r.file}`), h("b", {}, r.name))))
        : empty("Aucun fichier pour l'instant. Ajoutez le premier."));
    openDialog(dialog, () => resolve(chosen));
  });
}

export async function media({ reload }) {
  const rows = await api("media");
  const remove = async (r) => {
    if (!(await ask({ title: "Supprimer ce fichier ?", text: `« ${r.name} » sera effacé pour de bon. S'il est utilisé sur le site, son image disparaîtra.`, yes: "Supprimer", bad: true }))) return;
    try { await api(`media/${r.id}`, { method: "DELETE" }); toast("Fichier supprimé."); reload(); } catch (e) { toast(e.message, { bad: true }); }
  };
  const zone = h("div", { class: "zone" },
    rows.length ? h("div", { class: "grid" }, rows.map((r) => h("figure", { class: "pick" }, preview(`/media/${r.file}`),
      h("figcaption", {}, h("div", {}, h("b", { title: r.name }, r.name), h("small", {}, size(r.size))),
        h("button", { type: "button", class: "square bad", "aria-label": `Supprimer ${r.name}`, title: "Supprimer", onclick: () => remove(r) }, icon("trash-2"))))))
      : empty("Déposez vos fichiers ici. Les images déjà en ligne sont livrées avec le site."));
  zone.addEventListener("dragover", (e) => { e.preventDefault(); zone.classList.add("over"); });
  zone.addEventListener("dragleave", (e) => { if (!zone.contains(e.relatedTarget)) zone.classList.remove("over"); });
  zone.addEventListener("drop", (e) => { e.preventDefault(); zone.classList.remove("over"); upload([...e.dataTransfer.files], reload); });
  return [pageHead("Fichiers", "Images JPEG, PNG ou WebP et CV en PDF, 12 Mo au plus. Une image de projet fait 1600 × 900.", uploader(IMAGES + ",application/pdf", true, reload)), zone];
}
