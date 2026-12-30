"use client";

import { useEffect, useState } from "react";

import { asset } from "@/lib/api";
import type { Lang } from "@/lib/i18n";
import { track } from "@/lib/track";

/** Ouvre la fenêtre d'impression sur le vrai PDF, à défaut le PDF dans un onglet. */
async function printPdf(url: string, tab: () => void): Promise<void> {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(String(res.status));
    const file = URL.createObjectURL(new Blob([await res.blob()], { type: "application/pdf" }));
    document.getElementById("cv-frame")?.remove();
    const frame = document.createElement("iframe");
    frame.id = "cv-frame";
    frame.title = "CV";
    frame.onload = () => {
      try {
        frame.contentWindow?.focus();
        frame.contentWindow?.print();
      } catch {
        tab();
      }
    };
    frame.src = file;
    document.body.append(frame);
  } catch {
    tab();
  }
}

// Imprimer la page n'a pas d'intérêt : Ctrl+P imprime le CV. Le menu du
// navigateur ne se laisse pas intercepter, alors la version papier de la page
// est, elle aussi, le CV.
export function PrintCv({ cv, lang }: { cv: string; lang: Lang }) {
  const url = asset(cv);
  const [sheet, setSheet] = useState(false);

  useEffect(() => {
    // L'image du papier n'est chargée qu'une fois la page tranquille.
    const timer = setTimeout(() => setSheet(true), 3000);
    const prepare = () => setSheet(true);
    window.addEventListener("beforeprint", prepare);
    function onKey(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      if (event.key.toLowerCase() !== "p") return;
      event.preventDefault();
      if (event.repeat) return;
      track("cv", "print");
      void printPdf(url, () => window.open(url, "_blank") ?? window.location.assign(url));
    }
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("beforeprint", prepare);
      window.removeEventListener("keydown", onKey);
    };
  }, [url]);

  return (
    <div className="print-cv">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {sheet ? <img src={`/cv-print-${lang}.webp`} alt="CV" /> : null}
    </div>
  );
}
