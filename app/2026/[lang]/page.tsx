import { notFound } from "next/navigation";

import { Portfolio } from "@/components/portfolio";
import { getContent, isLang } from "@/lib/i18n";

// Régénérée une fois par jour, pour que l'année du pied de page reste juste.
export const revalidate = 86400;

export default async function Page({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return (
    <Portfolio
      lang={lang}
      content={getContent(lang)}
      buildYear={new Date().getFullYear()}
    />
  );
}
