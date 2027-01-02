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
  display: ["Affichage", "eye", "Les langues, le thème et les parties du site."],
  theme: ["Couleurs", "palette", "Les couleurs du site, en thème clair et en thème sombre. L'aperçu suit ce que vous choisissez."],
  labels: ["Textes de l'interface", "type", "Le menu, les boutons et les petites phrases du site. {first} devient la première année de contributions."],
  settings: ["GitHub et lieu", "settings", "Le compte GitHub, le lieu et ce qui règle le site."],
  edition2026: ["Édition 2026", "history", "L'ancien portfolio, toujours en ligne à l'adresse /2026."],
  seo: ["Google et partages", "search", "Le titre et la description vus dans Google et sur les réseaux."],
};

// Ces parties n'existent qu'une fois, quelle que soit la langue.
export const SINGLE = new Set(["theme", "settings"]);

export const NAMES = {
  name: "Nom", role: "Métier ou rôle", lead: "Phrase d'accroche", status: "Disponibilité", landscape: "Légende du relief",
  email: "Email", whatsapp: "Lien WhatsApp", phone: "Téléphone", cv: "Fichier du CV", title: "Titre", text: "Texte",
  strengths: "Points forts", more: "Titre des autres projets", moreText: "Texte des autres projets", projects: "Projets",
  line: "Phrase courte", description: "Description", image: "Image", tech: "Technologies", link: "Lien", featured: "Mis en avant, avec une grande image",
  before: "Avant l'IA", after: "Avec l'IA", items: "Éléments", value: "Valeur", label: "Légende", year: "Année", alt: "Description de l'image",
  wide: "Photo en largeur", poster: "Affiche sous le texte", posterAlt: "Description de l'affiche", jobs: "Postes", company: "Entreprise",
  period: "Période", points: "Détails", groups: "Groupes", icon: "Icône", mono: "Icône en une couleur", languages: "Langues parlées",
  cvPrint: "Image du CV imprimé", shareImage: "Image de partage, 1200 × 630",
  light: "Thème clair", dark: "Thème sombre", accent: "Couleur principale", background: "Fond de la page", surface: "Fond des cartes", ink: "Texte",
  muted: "Texte discret", panel: "Grands panneaux", panelSoft: "Boutons des panneaux", panelInk: "Texte des panneaux", panelMuted: "Texte discret des panneaux",
  githubUsername: "Compte GitHub", githubSince: "Première année montrée", timeZone: "Fuseau horaire, par exemple Europe/Paris", city: "Ville",
  country: "Pays, en deux lettres", favicon: "Icône de l'onglet", previousUrl: "Lien vers l'ancienne édition, vide pour le cacher",
  menuProjects: "Menu : projets", menuJourney: "Menu : parcours", menuContact: "Menu : contact", menuCv: "Menu : bouton du CV", menuLabel: "Nom du menu, lu à voix haute",
  skip: "Lien pour aller au contenu", downloadCv: "Bouton du CV", whatsappButton: "Bouton WhatsApp", copyEmail: "Bouton pour copier l'email", copied: "Après la copie",
  themeButton: "Bouton du thème", languageButton: "Bouton de la langue", opens: "Annonce d'un nouvel onglet", pickYear: "Choix de l'année, lu à voix haute",
  allYears: "Toutes les années", contributions: "Mot « contributions »", contributionsOn: "Mot avant une date", jobDetails: "Détail du poste, lu à voix haute",
  strengthsLabel: "Points forts, lu à voix haute", previousEdition: "Phrase de l'ancienne édition", elsewhere: "Réseaux, lu à voix haute", home: "Accueil, lu à voix haute",
  statsOn: "Visites mesurées", statsRefuse: "Bouton pour refuser", statsOff: "Visites non mesurées", statsAccept: "Bouton pour accepter",
  meta: "Pied de page et partage", copyright: "Mention de droits, {year} devient l'année", madeIn: "Phrase du pied de page",
  hero: "Ouverture", firstName: "Prénom", lastName: "Nom de famille", tagline: "Phrase d'accroche", highlights: "Points à retenir, trois lignes", availability: "Disponibilité",
  location: "Lieu", current: "En ce moment", domain: "Domaine", experience: "Expérience", expertise: "Expertise, une par ligne", about: "Présentation",
  paragraphs: "Paragraphes, un par ligne", education: "Formation", degree: "Diplôme", school: "École", contact: "Contact", address: "Adresse", positions: "Postes",
  tasks: "Réalisations", work: "Travailler avec moi", shown: "Montrer cette partie", offers: "Offres", details: "Détails, un par ligne", subject: "Objet de l'email",
  whatsappLink: "Lien WhatsApp", gallery: "Galerie", community: "Communauté", organization: "Organisation", skills: "Outils", bgMuted: "Fond gris",
  publications: "Publications", readTime: "Temps de lecture", socials: "Réseaux sociaux", handle: "Identifiant", ui: "Textes de l'interface", nav: "Menu",
  themeLabel: "Bouton du thème", langLabel: "Bouton de la langue", navTo: "Aller à, lu à voix haute", intro: "Ouverture", thoughts: "Publications", connect: "Contact",
  and: "Mot « et »", currently: "En ce moment", viewProject: "Lien du projet", readMore: "Lire la suite", connectText: "Texte du contact", colon: "Deux-points",
  basedIn: "Basé à", keywords: "Mots pour les moteurs, un par ligne",
  languagesTitle: "Titre des langues", level: "Niveau", photo: "Photo", photos: "Photos", excerpt: "Extrait", date: "Date", url: "Lien",
};

// PostgreSQL range les clés par longueur : l'écran les remet dans l'ordre de lecture.
const ORDER = ["name", "year", "role", "company", "period", "title", "line", "text", "description", "level", "lead", "status", "landscape",
  "image", "photo", "wide", "alt", "poster", "posterAlt", "icon", "mono", "tech", "link", "url", "featured", "more", "moreText", "before", "after", "projects",
  "accent", "panelInk", "panelMuted", "background", "surface", "ink", "muted", "panel", "panelSoft", "light", "dark",
  "githubUsername", "githubSince", "timeZone", "city", "country", "previousUrl", "favicon",
  "menuProjects", "menuJourney", "menuContact", "menuCv", "downloadCv", "whatsappButton", "copyEmail", "copied", "themeButton", "languageButton",
  "allYears", "contributions", "contributionsOn", "statsOn", "statsRefuse", "statsOff", "statsAccept", "previousEdition",
  "skip", "opens", "menuLabel", "pickYear", "jobDetails", "strengthsLabel", "elsewhere", "home", "cv", "cvPrint", "shareImage"];
const rank = (key) => (ORDER.indexOf(key) + 1) || ORDER.length;
export const ordered = (o) => Object.keys(o).sort((a, b) => rank(a) - rank(b));

export const LONG = new Set(["text", "description", "excerpt", "moreText", "lead", "landscape"]);
export const FILES = new Set(["image", "poster", "photo", "cv", "icon", "cvPrint", "shareImage", "favicon"]);
export const COLOURS = new Set(["accent", "panelInk", "panelMuted", "background", "surface", "ink", "muted", "panel", "panelSoft"]);
export const WORDS = new Set(["tech"]);
// Des listes de phrases : une par ligne dans un grand champ.
export const LINES = new Set(["highlights", "expertise", "paragraphs", "details", "keywords"]);
export const isText = (key, value) => WORDS.has(key) || (LINES.has(key) && Array.isArray(value));
// Ces champs n'ont qu'une valeur pour les deux langues, sauf demande contraire.
export const SHARED = new Set(["link", "url", "email", "whatsapp", "phone", "featured", "mono", "icon", "photo", "image", "poster", "year", "wide", "favicon", "previousUrl",
  "githubUsername", "githubSince", "timeZone", "city", "country", "accent", "panelInk", "panelMuted", "background", "surface", "ink", "muted", "panel", "panelSoft"]);
// Un ajout se place en bas de ces listes, en haut des autres.
export const AT_END = new Set(["journey", "items", "points", "languages", "photos", "strengths", "groups"]);
export const MODELS = {
  jobs: { role: "", company: "", period: "", points: [], tech: [] },
  points: { name: "", link: "", text: "" },
};
export const titleOf = (item) => String(item.title || item.role || item.name || item.label || item.degree || item.text || item.alt || "Sans titre");
export const subtitleOf = (item) => String(item.line || item.company || item.period || item.date || item.level
  || (item.title || item.name ? item.link || item.url || item.text || "" : "") || "");
