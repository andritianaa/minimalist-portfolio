import { notFound } from "next/navigation";

import { Portfolio } from "@/components/portfolio";
import { isLang2026 } from "@/lib/languages";
import { getEdition2026 } from "@/lib/site";

export default async function Page({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLang2026(lang)) notFound();
  return (
    <Portfolio
      lang={lang}
      content={await getEdition2026(lang)}
      buildYear={new Date().getFullYear()}
    />
  );
}
