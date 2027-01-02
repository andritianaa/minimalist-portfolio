// Les parties du site : nom dans le menu, icône, et ce qu'elles montrent.
export const SECTIONS = {
  work: ["Projets", "briefcase", "Les projets mis en avant ont une grande image. L'ordre de la liste est celui du site."],
  journey: ["Parcours", "milestone", "Une étape par année. Écrivez {total} ou {2026} : le site les remplace par vos contributions GitHub du jour."],
  stack: ["Outils", "wrench", "Les groupes avec des icônes s'affichent en grand, les autres en liste."],
  hero: ["Ouverture", "house", "Le premier écran : votre nom, votre métier et votre phrase d'accroche."],
  about: ["Présentation", "user", "Qui vous êtes et vos points forts."],
  craft: ["L'IA et moi", "sparkles", "Votre production avant et avec l'IA."],
  community: ["Communautés", "messages-square", "Vos engagements et leurs photos."],
  posts: ["Publications", "newspaper", "Les publications LinkedIn montrées sur le site."],
  contact: ["Contact et CV", "mail", "Vos coordonnées et le CV à télécharger."],
  socials: ["Réseaux sociaux", "share-2", "Les liens en bas du site."],
  seo: ["Google et partages", "search", "Le titre et la description vus dans Google et sur les réseaux."],
};

export const NAMES = {
  name: "Nom", role: "Métier ou rôle", lead: "Phrase d'accroche", status: "Disponibilité", landscape: "Légende du relief",
  email: "Email", whatsapp: "Lien WhatsApp", phone: "Téléphone", cv: "Fichier du CV", title: "Titre", text: "Texte",
  strengths: "Points forts", more: "Titre des autres projets", moreText: "Texte des autres projets", projects: "Projets",
  line: "Phrase courte", description: "Description", image: "Image", tech: "Technologies", link: "Lien", featured: "Mis en avant, avec une grande image",
  before: "Avant l'IA", after: "Avec l'IA", items: "Éléments", value: "Valeur", label: "Légende", year: "Année", alt: "Description de l'image",
  wide: "Photo en largeur", poster: "Affiche sous le texte", posterAlt: "Description de l'affiche", jobs: "Postes", company: "Entreprise",
  period: "Période", points: "Détails", groups: "Groupes", icon: "Icône", mono: "Icône en une couleur", languages: "Langues parlées",
  languagesTitle: "Titre des langues", level: "Niveau", photo: "Photo", photos: "Photos", excerpt: "Extrait", date: "Date", url: "Lien",
};

// PostgreSQL range les clés par longueur : l'écran les remet dans l'ordre de lecture.
const ORDER = ["name", "year", "role", "company", "period", "title", "line", "text", "description", "level", "lead", "status", "landscape",
  "image", "photo", "wide", "alt", "poster", "posterAlt", "icon", "mono", "tech", "link", "url", "featured", "more", "moreText", "before", "after", "projects"];
const rank = (key) => (ORDER.indexOf(key) + 1) || ORDER.length;
export const ordered = (o) => Object.keys(o).sort((a, b) => rank(a) - rank(b));

export const LONG = new Set(["text", "description", "excerpt", "moreText", "lead", "landscape"]);
export const FILES = new Set(["image", "poster", "photo", "cv", "icon"]);
export const WORDS = new Set(["tech"]);
// Ces champs n'ont qu'une valeur pour les deux langues, sauf demande contraire.
export const SHARED = new Set(["link", "url", "email", "whatsapp", "phone", "featured", "mono", "icon", "photo", "image", "poster", "year", "wide"]);
// Un ajout se place en bas de ces listes, en haut des autres.
export const AT_END = new Set(["journey", "items", "points", "languages", "photos", "strengths", "groups"]);
export const MODELS = {
  jobs: { role: "", company: "", period: "", points: [], tech: [] },
  points: { name: "", link: "", text: "" },
};
export const titleOf = (item) => String(item.title || item.role || item.name || item.label || item.text || item.alt || "Sans titre");
export const subtitleOf = (item) => String(item.line || item.company || item.period || item.date || item.level
  || (item.title || item.name ? item.link || item.url || item.text || "" : "") || "");
