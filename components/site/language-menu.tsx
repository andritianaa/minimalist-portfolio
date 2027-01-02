"use client";

import { useEffect, useRef, useState } from "react";

import { Flag } from "@/components/flag";
import { CheckIcon } from "@/components/site/icons";
import { LANG_COOKIE, LANGUAGES, type Lang } from "@/lib/languages";
import { track } from "@/lib/track";
import type { Labels } from "@/lib/site";

// Le choix est gardé un an : il passe avant la langue du navigateur.
function remember(lang: Lang) {
  track("language", lang);
  document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=31536000; samesite=lax`;
}

export function LanguageMenu({ lang, languages, t }: { lang: Lang; languages: Lang[]; t: Labels }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div className="lang" ref={box}>
      <button
        ref={trigger}
        type="button"
        className="icon-btn"
        aria-expanded={open}
        aria-controls="languages"
        aria-label={t.languageButton}
        title={t.languageButton}
        onClick={() => setOpen(!open)}
      >
        <Flag lang={lang} className="flag" />
      </button>
      <ul id="languages" className="lang-list" hidden={!open}>
        {languages.map((option) => (
          <li key={option}>
            <a
              href={`/${option}`}
              hrefLang={option}
              lang={option}
              aria-current={option === lang ? "true" : undefined}
              onClick={() => remember(option)}
            >
              <Flag lang={option} className="flag" />
              {LANGUAGES[option].name}
              {option === lang ? <CheckIcon /> : null}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
