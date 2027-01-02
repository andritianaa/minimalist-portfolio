// h("button", { onclick, class }, ...enfants) : tout texte passe par
// textContent, donc rien de ce qui est affiché ne peut devenir du HTML.
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === "class") el.className = value;
    else if (key.startsWith("on") || key === "value" || key === "checked") el[key] = value;
    else el.setAttribute(key, value === true ? "" : value);
  }
  el.append(...children.flat(9).filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

export function svg(tag, props = {}, ...children) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(props)) el.setAttribute(key, value);
  el.append(...children);
  return el;
}

let timer;
/** toast("Fait") ; toast("Retiré", { label: "Annuler", act }) ; toast("Refusé", { bad: true }) */
export function toast(message, { bad = false, label, act } = {}) {
  const el = document.getElementById("toast");
  const hide = () => { el.className = ""; el.inert = true; };
  el.replaceChildren(h("span", {}, message), ...(label ? [h("button", { type: "button", onclick: () => { hide(); act(); } }, label)] : []));
  el.inert = false;
  // Un dialogue ouvert passe devant toute la page : le message s'affiche dedans.
  (document.querySelector("dialog[open]:last-of-type") ?? document.body).append(el);
  el.className = bad ? "show bad" : "show";
  clearTimeout(timer);
  timer = setTimeout(hide, label ? 9000 : bad ? 7000 : 3500);
}

/** Ouvre un dialogue, le retire à la fermeture et garde le message affiché. */
export function openDialog(dialog, done = () => {}) {
  dialog.addEventListener("close", () => {
    if (dialog.contains(document.getElementById("toast"))) document.body.append(document.getElementById("toast"));
    dialog.remove();
    done();
  });
  dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
  document.body.append(dialog);
  dialog.showModal();
}

/** Demande une confirmation, rend true ou false. */
export function ask({ title, text, yes, bad = false }) {
  return new Promise((resolve) => {
    const dialog = h("dialog", { class: "ask", "aria-labelledby": "ask-title" },
    h("h2", { id: "ask-title" }, title), h("p", { class: "muted" }, text),
    h("form", { method: "dialog", class: "ends" }, h("button", { class: "btn", value: "no" }, "Annuler"), h("button", { class: bad ? "btn danger" : "btn main", value: "yes" }, yes)));
    openDialog(dialog, () => resolve(dialog.returnValue === "yes"));
  });
}

export class ApiError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

export async function api(path, { method = "GET", body, form } = {}) {
  let res;
  try {
    res = await fetch("/admin/api/" + path, {
      method,
      headers: { "X-Admin": "1", ...(body ? { "Content-Type": "application/json" } : {}) },
      body: form ?? (body ? JSON.stringify(body) : undefined),
    });
  } catch {
    throw new ApiError("Pas de connexion au serveur.", 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error ?? "Le serveur a refusé la demande.", res.status);
  return data;
}

export const number = (n) => new Intl.NumberFormat("fr-FR").format(n);

export function pageHead(title, text, ...actions) {
  return h("header", { class: "head" }, h("div", {}, h("h1", {}, title), text ? h("p", { class: "muted" }, text) : null), h("div", { class: "ends" }, actions));
}

export const empty = (...children) => h("div", { class: "empty" }, children);
