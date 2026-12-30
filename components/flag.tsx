import type { Lang } from "@/lib/i18n";

// Drapeaux dessinés et non en emoji : Windows n'affiche pas les emojis drapeaux.
export function Flag({ lang, className }: { lang: Lang; className?: string }) {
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
