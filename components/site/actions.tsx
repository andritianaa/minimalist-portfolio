"use client";

import { useEffect, useRef, useState } from "react";

import { CheckIcon, CopyIcon, DownloadIcon, MoonIcon, SunIcon, WhatsappIcon } from "@/components/site/icons";
import { asset } from "@/lib/api";
import type { Labels } from "@/lib/labels";
import type { Site } from "@/lib/site";
import { toggleTheme } from "@/lib/theme";
import { track } from "@/lib/track";

export function CopyEmail({ email, t, plain }: { email: string; t: Labels; plain?: boolean }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    track("email", plain ? "contact" : "hero");
    try {
      await navigator.clipboard.writeText(email);
    } catch {
      // Presse-papiers refusé : le logiciel de messagerie prend le relais.
      window.location.href = `mailto:${email}`;
      return;
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2200);
  }

  return (
    <button type="button" className={plain ? "mail" : "btn btn-quiet"} onClick={copy}>
      {plain ? <span className="mail-text">{email}</span> : null}
      <span className={plain ? "mail-hint" : "btn-in"} aria-live="polite">
        {copied ? <CheckIcon /> : <CopyIcon />}
        {copied ? t.copied : t.copyEmail}
      </span>
    </button>
  );
}

export function Actions({ contact, t, place }: { contact: Site["contact"]; t: Labels; place: string }) {
  return (
    <div className="actions">
      <a className="btn btn-main" href={asset(contact.cv)} download data-track="cv" data-target={place}>
        <span className="btn-in"><DownloadIcon />{t.downloadCv}</span>
      </a>
      <a className="btn btn-quiet" href={contact.whatsapp} target="_blank" rel="noreferrer" data-track="whatsapp" data-target={place}>
        <span className="btn-in"><WhatsappIcon />{t.whatsapp}</span>
      </a>
      {place === "hero" ? <CopyEmail email={contact.email} t={t} /> : null}
    </div>
  );
}

// Deux états seulement, clair et sombre : le bouton montre celui où il mène.
export function ThemeToggle({ t }: { t: Labels }) {
  return (
    <button
      type="button"
      className="icon-btn theme-btn"
      onClick={(event) => {
        const dark = document.documentElement.classList.contains("dark");
        toggleTheme(event.currentTarget);
        track("theme", dark ? "light" : "dark");
      }}
      aria-label={t.theme}
      title={t.theme}
    >
      <MoonIcon />
      <SunIcon />
    </button>
  );
}
