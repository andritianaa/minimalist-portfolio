"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { isLang, LANG_COOKIE, type Lang } from "@/lib/i18n";

// Drapeaux dessinés et non en emoji : Windows n'affiche pas les emojis drapeaux.
function Flag({ lang }: { lang: Lang }) {
  const className = "h-3.5 w-5 shrink-0 rounded-[2px]";
  if (lang === "fr") {
    return (
      <svg viewBox="0 0 60 42" className={className} aria-hidden="true">
        <path fill="#fff" d="M0 0h60v42H0z" />
        <path fill="#0055a4" d="M0 0h20v42H0z" />
        <path fill="#ef4135" d="M40 0h20v42H40z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 60 42" className={className} aria-hidden="true">
      <path fill="#012169" d="M0 0h60v42H0z" />
      <path stroke="#fff" strokeWidth="8" d="m0 0 60 42M60 0 0 42" />
      <path stroke="#c8102e" strokeWidth="3.5" d="m0 0 60 42M60 0 0 42" />
      <path stroke="#fff" strokeWidth="14" d="M30 0v42M0 21h60" />
      <path stroke="#c8102e" strokeWidth="8" d="M30 0v42M0 21h60" />
    </svg>
  );
}

const OPTIONS: { lang: Lang; label: string }[] = [
  { lang: "en", label: "English" },
  { lang: "fr", label: "Français" },
];

// Le choix est gardé un an : il passe avant la langue du navigateur.
function chooseLang(next: Lang) {
  document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
  if (window.location.pathname === "/2026") window.location.reload();
  else window.location.assign("/2026");
}

export function LanguageMenu({ lang, label }: { lang: Lang; label: string }) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger className="lang-trigger" aria-label={label}>
        <Flag lang={lang} />
        <svg
          viewBox="0 0 24 24"
          className="chevron"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8}>
        <DropdownMenuRadioGroup
          value={lang}
          onValueChange={(value) => {
            if (isLang(value) && value !== lang) chooseLang(value);
          }}
        >
          {OPTIONS.map((option) => (
            <DropdownMenuRadioItem
              key={option.lang}
              value={option.lang}
              lang={option.lang}
              className="cursor-pointer gap-2.5"
            >
              <Flag lang={option.lang} />
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
