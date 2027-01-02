// Facultative : sans elle, le site affiche content/ et ne mesure rien.
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");

/** Les fichiers ajoutés depuis l'administration sont servis par l'API. */
export const asset = (path: string): string =>
  path.startsWith("/media/") ? API_URL + path : path;
