import { api, h, pageHead, toast } from "./dom.js";

export async function account({ me }) {
  const error = h("p", { class: "error", role: "alert" });
  const form = h("form", {
    class: "card narrow",
    onsubmit: async (event) => {
      event.preventDefault();
      error.textContent = "";
      const { current, next, again } = Object.fromEntries(new FormData(form));
      if (next !== again) { error.textContent = "Les deux nouveaux mots de passe sont différents."; return; }
      try {
        await api("password", { method: "PUT", body: { current, next } });
        form.reset();
        toast("Mot de passe changé. Les autres appareils sont déconnectés.");
      } catch (e) { error.textContent = e.message; }
    },
  },
  h("h2", {}, "Changer le mot de passe"),
  h("input", { type: "email", autocomplete: "username", value: me.email, class: "hidden", tabindex: "-1", "aria-hidden": "true" }),
  h("label", {}, "Mot de passe actuel", h("input", { name: "current", type: "password", autocomplete: "current-password", required: true })),
  h("label", {}, "Nouveau mot de passe, 12 caractères au moins", h("input", { name: "next", type: "password", autocomplete: "new-password", minlength: "12", maxlength: "72", required: true })),
  h("label", {}, "Le même, encore une fois", h("input", { name: "again", type: "password", autocomplete: "new-password", required: true })),
  error, h("button", { class: "btn main" }, "Changer le mot de passe"));
  return [pageHead("Compte", `Connecté avec ${me.email}`), form];
}
