import site from "@/content/site.json";
import type { Theme } from "@/lib/site";

const HEX = /^#[0-9a-f]{6}$/i;

// Une couleur illisible est remplacée par celle livrée avec le code : rien
// d'autre qu'une couleur n'entre dans la feuille de style.
function clean<T extends Record<string, unknown>>(value: T, model: T): T {
  return Object.fromEntries(
    Object.entries(model).map(([key, fallback]) => {
      const got = value?.[key];
      if (typeof fallback === "object") return [key, clean(got as Theme["light"], fallback as Theme["light"])];
      return [key, typeof got === "string" && HEX.test(got) ? got : fallback];
    }),
  ) as T;
}

export const colours = (theme: Theme): Theme => clean(theme, site.theme);

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const contrast = (a: string, b: string): number => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

/** Les couleurs du contenu, prêtes pour site.css. */
export function themeCss(theme: Theme): string {
  const { accent, light, dark, panelInk, panelMuted } = colours(theme);
  // Le texte posé sur la couleur principale prend la plus lisible des deux encres.
  const onAccent = contrast(accent, light.panel) >= contrast(accent, panelInk) ? light.panel : panelInk;
  const mode = (c: Theme["light"]) =>
    `--bg:${c.background};--surface:${c.surface};--ink:${c.ink};--muted:${c.muted};--panel:${c.panel};--panel-2:${c.panelSoft}`;
  return `html:root{--accent:${accent};--on-accent:${onAccent};--panel-ink:${panelInk};--panel-muted:${panelMuted};${mode(light)}}html.dark{${mode(dark)}}`;
}
