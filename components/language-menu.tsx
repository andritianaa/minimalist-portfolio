"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Flag } from "@/components/flag";
import { isLang, LANG_COOKIE, type Lang } from "@/lib/i18n";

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
        <Flag lang={lang} className="h-3.5 w-5 shrink-0 rounded-[2px]" />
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
              <Flag lang={option.lang} className="h-3.5 w-5 shrink-0 rounded-[2px]" />
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
