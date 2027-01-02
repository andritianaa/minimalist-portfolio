import { API_URL } from "@/lib/api";

const ID = "visitor";
const REFUSED = "no-stats";

type Privacy = Navigator & { globalPrivacyControl?: boolean };

const stored = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

export function measured(): boolean {
  const asked = navigator.doNotTrack === "1" || (navigator as Privacy).globalPrivacyControl;
  return !asked && stored(REFUSED) === null;
}

// Refuser efface aussi l'identifiant : accepter de nouveau en crée un autre.
export function setMeasured(on: boolean): void {
  try {
    if (on) localStorage.removeItem(REFUSED);
    else {
      localStorage.setItem(REFUSED, "1");
      localStorage.removeItem(ID);
    }
  } catch {}
}

// Un numéro au hasard, propre à ce site : il sert à reconnaître un visiteur qui
// revient, et ne dit rien de lui.
function visitorId(): string {
  const known = stored(ID);
  if (known) return known;
  const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  try {
    localStorage.setItem(ID, id);
    return id;
  } catch {
    return "";
  }
}

export function track(kind: string, target = ""): void {
  if (!API_URL || location.hostname === "localhost" || !measured()) return;
  const body = JSON.stringify({
    kind,
    target,
    visitor: visitorId(),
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
