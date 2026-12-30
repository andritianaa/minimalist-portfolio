import { API_URL } from "@/lib/api";

// Mesure sans cookie ni identifiant : l'API ne garde ni adresse IP ni
// empreinte durable. Un visiteur qui demande à ne pas être suivi ne l'est pas.
export function track(kind: string, target = ""): void {
  if (navigator.doNotTrack === "1" || location.hostname === "localhost") return;
  const body = JSON.stringify({
    kind,
    target,
    path: location.pathname,
    lang: document.documentElement.lang,
    referrer: document.referrer,
  });
  void fetch(`${API_URL}/v1/collect`, {
    method: "POST",
    body,
    keepalive: true,
    headers: { "Content-Type": "application/json" },
  }).catch(() => {});
}
