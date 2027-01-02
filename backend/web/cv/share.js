import { h, toast } from "../dom.js";
import { icon } from "../icons.js";
import { send } from "../media.js";
import { changed, load, save, store } from "../store.js";
import { frenchName } from "../languages.js";
import { download, fileName, pageCanvas, saveFile } from "./builder.js";
import { group, head } from "./parts.js";

/** L'image imprimée quand on passe par le menu du navigateur : toutes les pages l'une sous l'autre. */
async function printImage(b, pdf) {
  const file = await b.E.getDocument({ data: pdf.slice(0), isEvalSupported: false }).promise;
  const pages = [];
  for (let n = 1; n <= file.numPages; n++) pages.push(await pageCanvas(file, n, 1240 / Math.min(devicePixelRatio || 1, 2)));
  file.loadingTask.destroy();
  // Un demi-millimètre de moins que la feuille, sinon le navigateur ajoute une page blanche.
  const width = pages[0].width, height = Math.round(width * 296.5 / 210), all = h("canvas", { width, height: height * pages.length }), draw = all.getContext("2d");
  pages.forEach((p, n) => draw.drawImage(p, 0, 0, width, Math.min(height, p.height), 0, n * height, width, Math.min(height, p.height)));
  return new Promise((yes) => all.toBlob(yes, "image/webp", 0.9));
}

async function toSite(b, button) {
  button.disabled = true;
  try {
    await load();
    const contact = store.data[b.lang]?.contact;
    if (!contact) throw new Error(`activez d'abord la langue « ${frenchName(b.lang)} » dans Affichage.`);
    const pdf = await b.pdf(), image = await printImage(b, pdf), name = fileName(b);
    const cv = await send(new File([pdf], name + ".pdf", { type: "application/pdf" }));
    const print = cv && await send(new File([image], name + ".webp", { type: "image/webp" }));
    if (!print) return;
    contact.cv = `/media/${cv.file}`;
    contact.cvPrint = `/media/${print.file}`;
    changed();
    if (await save()) toast("Le CV est dans le brouillon du site. Cliquez sur Publier pour le mettre en ligne.");
  } catch (e) {
    toast("Le CV n'a pas pu aller sur le site : " + e.message, { bad: true });
  } finally { button.disabled = false; }
}

export function share(b) {
  const title = (key) => b.E.getResumeSectionTitle(b.data, key);
  const row = (name, text, act) => h("li", {}, h("button", { type: "button", class: "cv-open", onclick: (e) => act(e.currentTarget) }, h("b", {}, name), h("small", {}, text)), icon("download"));
  const copy = h("button", { type: "button", class: "btn", onclick: async () => {
    try { await navigator.clipboard.writeText(b.E.buildMarkdown(b.data, title)); toast("Texte copié."); } catch { toast("Le navigateur a refusé la copie.", { bad: true }); }
  } }, icon("copy"), "Copier le texte");
  return [
    head("Exporter"),
    group("Sur le site", h("p", { class: "muted" }, `Remplace le CV que les visiteurs téléchargent et impriment en ${frenchName(b.lang).toLowerCase()}.`), h("button", { type: "button", class: "btn main", onclick: (e) => toSite(b, e.currentTarget) }, icon("upload"), "Mettre sur le site")),
    group("Sur votre ordinateur", h("ul", { class: "cv-rows" },
      row("PDF", "À envoyer aux recruteurs", (button) => download(b, button)),
      row("Word", "Quand un formulaire l'exige, mise en page simplifiée", async (button) => {
        button.disabled = true;
        try { saveFile(await (await b.E.loadWord()).buildDocx(b.data, title, { includeCoverLetterHeader: true }), fileName(b) + ".docx"); } catch (e) { toast("Le fichier Word n'a pas pu se créer : " + e.message, { bad: true }); }
        button.disabled = false;
      }),
      row("JSON", "Une sauvegarde, lisible par Reactive Resume", () => saveFile(new Blob([JSON.stringify(b.data, null, 2)], { type: "application/json" }), fileName(b) + ".json")))),
    group("En texte", h("p", { class: "muted" }, "Pour coller le CV dans un formulaire ou un message."), copy),
  ];
}
