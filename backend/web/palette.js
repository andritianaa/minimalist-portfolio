import { ask, h, toast } from "./dom.js";
import { changed } from "./store.js";

const ORIGINAL = {
  accent: "#ff5a2b", panelInk: "#fbf6f2", panelMuted: "#b9aca4",
  light: { background: "#f5f5f5", surface: "#e8e8e8", ink: "#14100e", muted: "#645d58", panel: "#14100e", panelSoft: "#231c18" },
  dark: { background: "#0b0908", surface: "#1a1512", ink: "#f6f0ec", muted: "#aa9f98", panel: "#1a1512", panelSoft: "#2a221d" },
};

const luminance = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  .map((c) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

// 4,5 est le seuil de lisibilité d'un texte courant, 3 celui d'un grand texte.
const problems = (t) => [["light", "thème clair"], ["dark", "thème sombre"]].flatMap(([mode, name]) => [
  [t[mode].ink, t[mode].background, 4.5, "le texte sur le fond"],
  [t[mode].ink, t[mode].surface, 4.5, "le texte sur les cartes"],
  [t[mode].muted, t[mode].background, 4.5, "le texte discret sur le fond"],
  [t.panelInk, t[mode].panel, 4.5, "le texte des panneaux"],
  [t.panelInk, t[mode].panelSoft, 4.5, "le texte des boutons des panneaux"],
  [t.panelMuted, t[mode].panel, 4.5, "le texte discret des panneaux"],
  [t.accent, t[mode].panel, 3, "la couleur principale sur les panneaux"],
].filter(([a, b, least]) => contrast(a, b) < least).map(([, , , what]) => `${what} (${name})`));

/** L'aperçu des couleurs, clair et sombre, et ce qui se lirait mal. */
export function palette(theme, reload) {
  const draw = () => {
    const sides = ["light", "dark"].map((mode) => {
      const c = theme[mode];
      const onAccent = contrast(theme.accent, theme.light.panel) >= contrast(theme.accent, theme.panelInk) ? theme.light.panel : theme.panelInk;
      const paint = (el, style) => { Object.assign(el.style, style); return el; };
      return paint(h("div", { class: "sample" },
        paint(h("div", { class: "sample-panel" }, h("b", {}, "Votre nom"), paint(h("span", {}, "Votre métier"), { color: theme.accent }),
          paint(h("span", {}, "Texte discret"), { color: theme.panelMuted }),
          h("div", {}, paint(h("i", {}, "Bouton"), { background: theme.accent, color: onAccent }), paint(h("i", {}, "Bouton"), { background: c.panelSoft }))),
          { background: c.panel, color: theme.panelInk }),
        h("b", {}, "Un titre"), paint(h("span", {}, "Un texte discret"), { color: c.muted }),
        paint(h("div", { class: "sample-card" }, "Une carte"), { background: c.surface })), { background: c.background, color: c.ink });
    });
    samples.replaceChildren(...sides);
    const list = problems(theme);
    warning.hidden = !list.length;
    warning.textContent = `Difficile à lire : ${list.join(", ")}.`;
  };
  const samples = h("div", { class: "samples", "aria-hidden": "true" });
  const warning = h("p", { class: "readable", role: "status" });
  const reset = async () => {
    if (!(await ask({ title: "Remettre les couleurs d'origine ?", text: "Toutes les couleurs du brouillon sont remplacées. Le site ne change qu'à la publication.", yes: "Remettre" }))) return;
    Object.assign(theme, structuredClone(ORIGINAL));
    changed();
    toast("Les couleurs d'origine sont revenues dans le brouillon.");
    reload();
  };
  const box = h("section", { class: "part" }, h("header", { class: "bar" }, h("h2", {}, "Aperçu"),
    h("button", { type: "button", class: "btn small", onclick: reset }, "Couleurs d'origine")), samples, warning);
  draw();
  return { box, draw };
}
