"use client";

import { useEffect, useRef, useState } from "react";

import { Flag } from "@/components/flag";
import { CheckIcon } from "@/components/site/icons";
import { LANG_COOKIE, type Lang } from "@/lib/i18n";
import type { Labels } from "@/lib/labels";
import { track } from "@/lib/track";

const LANGUAGES: { lang: Lang; name: string }[] = [
  { lang: "fr", name: "Français" },
  { lang: "en", name: "English" },
];

// Le choix est gardé un an : il passe avant la langue du navigateur.
function remember(lang: Lang) {
  track("language", lang);
  document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=31536000; samesite=lax`;
}

export function LanguageMenu({ lang, t }: { lang: Lang; t: Labels }) {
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
        aria-label={t.language}
        title={t.language}
        onClick={() => setOpen(!open)}
      >
        <Flag lang={lang} className="flag" />
      </button>
      <ul id="languages" className="lang-list" hidden={!open}>
        {LANGUAGES.map((option) => (
          <li key={option.lang}>
            <a
              href={`/${option.lang}`}
              hrefLang={option.lang}
              lang={option.lang}
              aria-current={option.lang === lang ? "true" : undefined}
              onClick={() => remember(option.lang)}
            >
              <Flag lang={option.lang} className="flag" />
              {option.name}
              {option.lang === lang ? <CheckIcon /> : null}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
