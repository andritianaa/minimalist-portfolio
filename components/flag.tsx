import type { Lang } from "@/lib/languages";

// Des images et non des emojis : Windows n'affiche pas les emojis drapeaux.
// Dessins de flag-icons (licence MIT), dans public/flags.
export function Flag({ lang, className }: { lang: Lang; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/flags/${lang}.svg`} alt="" width={24} height={18} loading="lazy" className={className} />;
}
