import type { Lang } from "@/lib/i18n";

const fr = {
  projects: "Projets",
  journey: "Parcours",
  contact: "Contact",
  menu: "Navigation principale",
  skip: "Aller au contenu",
  downloadCv: "Télécharger mon CV",
  whatsapp: "Me parler sur WhatsApp",
  copyEmail: "Copier mon email",
  copied: "Email copié",
  theme: "Changer de thème",
  language: "English",
  languageHint: "Read this page in English",
  open: "Ouvrir",
  opens: "s'ouvre dans un nouvel onglet",
  years: "Choisir une année",
  all: "Depuis 2021",
  contributions: "contributions",
  contributionsOn: "le",
  noLink: "Projet privé",
  details: "Le détail du poste",
  previous: "L'édition 2026 de ce site reste en ligne :",
  elsewhere: "Ailleurs",
  home: "Accueil",
};

export type Labels = typeof fr;

const en: Labels = {
  projects: "Projects",
  journey: "Journey",
  contact: "Contact",
  menu: "Main navigation",
  skip: "Skip to content",
  downloadCv: "Download my resume",
  whatsapp: "Chat on WhatsApp",
  copyEmail: "Copy my email",
  copied: "Email copied",
  theme: "Toggle theme",
  language: "Français",
  languageHint: "Lire cette page en français",
  open: "Open",
  opens: "opens in a new tab",
  years: "Choose a year",
  all: "Since 2021",
  contributions: "contributions",
  contributionsOn: "on",
  noLink: "Private project",
  details: "What the job covered",
  previous: "The 2026 edition of this site is still online:",
  elsewhere: "Elsewhere",
  home: "Home",
};

export const labels: Record<Lang, Labels> = { fr, en };
