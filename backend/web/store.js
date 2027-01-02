import { api, ask, h, openDialog, toast } from "./dom.js";
import { icon } from "./icons.js";

// Le brouillon : une seule copie pour tous les écrans, enregistrée toute seule.
export const store = { data: null, revision: 0, changed: false, dirty: false };
let phase = "";
let saving = Promise.resolve();
let timer;
let onReplaced = () => {};

const LABELS = { wait: "Modifications en cours", saving: "Enregistrement", failed: "Non enregistré" };

export function paint() {
  const el = document.getElementById("save-state");
  if (!el) return;
  const key = phase || (store.changed ? "draft" : "live");
  el.dataset.state = key;
  el.textContent = LABELS[key] ?? (store.changed ? "Brouillon enregistré, pas encore en ligne" : "Tout est en ligne");
  document.getElementById("publish").disabled = !store.changed || phase === "failed";
}

export async function load() {
  if (store.dirty && !(await save())) return;
  Object.assign(store, await api("draft"), { dirty: false });
  phase = "";
  paint();
}

export function changed() {
  store.changed = true;
  store.dirty = true;
  phase = "wait";
  paint();
  clearTimeout(timer);
  timer = setTimeout(save, 900);
}

export function save() {
  clearTimeout(timer);
  saving = saving.then(async () => {
    if (!store.dirty) return true;
    store.dirty = false;
    phase = "saving";
    paint();
    try {
      const r = await api("draft", { method: "PUT", body: { data: store.data, revision: store.revision } });
      store.revision = r.revision;
      phase = store.dirty ? "wait" : "";
      paint();
      return true;
    } catch (e) {
      store.dirty = true;
      phase = "failed";
      paint();
      if (e.status === 409) toast(e.message, { bad: true, label: "Recharger", act: () => { store.dirty = false; onReplaced(); } });
      else toast(e.message, { bad: true, label: "Réessayer", act: save });
      return false;
    }
  });
  return saving;
}

export async function publish() {
  if (!(await save())) return;
  const button = document.getElementById("publish");
  button.disabled = true;
  try {
    await api("publish", { method: "POST" });
    store.changed = false;
    toast("C'est publié. Le site se met à jour dans la minute.");
    onReplaced();
  } catch (e) {
    toast(e.message, { bad: true });
  }
  paint();
}

export const when = (at) => new Date(at).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" });

export async function history() {
  if (store.dirty && !(await save())) return;
  const versions = await api("versions");
  const take = async (v, live) => {
    const ok = await ask({
      title: live ? "Abandonner le brouillon ?" : "Reprendre cette version ?",
      text: live ? "Le brouillon redevient identique au site en ligne." : `Le brouillon est remplacé par la version du ${when(v.at)}. Le site ne change qu'à la publication.`,
      yes: live ? "Abandonner" : "Reprendre", bad: live,
    });
    if (!ok) return;
    try {
      await api(`versions/${v.id}/restore`, { method: "POST" });
      dialog.close();
      toast(live ? "Le brouillon est revenu à la version en ligne." : "Version reprise dans le brouillon.");
      onReplaced();
    } catch (e) { toast(e.message, { bad: true }); }
  };
  const dialog = h("dialog", { class: "panel", "aria-labelledby": "history-title" },
    h("header", { class: "bar" }, h("h2", { id: "history-title" }, "Versions publiées"),
      h("button", { type: "button", class: "square", "aria-label": "Fermer", onclick: () => dialog.close() }, icon("x"))),
    h("ul", { class: "rows" }, versions.map((v, i) => h("li", {},
      h("div", { class: "grow" }, h("b", {}, when(v.at)), i === 0 ? h("small", {}, "Version en ligne") : null),
      i > 0 ? h("button", { type: "button", class: "btn small", onclick: () => take(v, false) }, "Reprendre")
        : store.changed ? h("button", { type: "button", class: "btn small bad", onclick: () => take(v, true) }, "Abandonner le brouillon") : null))));
  openDialog(dialog);
}

export const listen = (replaced) => { onReplaced = replaced; };

export function forget() {
  clearTimeout(timer);
  Object.assign(store, { data: null, revision: 0, changed: false, dirty: false });
  phase = "";
}

window.addEventListener("beforeunload", (event) => { if (store.dirty) event.preventDefault(); });
window.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s" && store.data) {
    event.preventDefault();
    save().then((ok) => ok && toast("Brouillon enregistré."));
  }
});
