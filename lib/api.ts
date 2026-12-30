export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "https://andritiana.araylab.com";

/** Les fichiers ajoutés depuis l'administration sont servis par l'API. */
export const asset = (path: string): string =>
  path.startsWith("/media/") ? API_URL + path : path;
