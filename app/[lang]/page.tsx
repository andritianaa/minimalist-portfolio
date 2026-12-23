import { notFound } from "next/navigation";

import { Portfolio } from "@/components/portfolio";
import { getContent, isLang } from "@/lib/i18n";

export default async function Page({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <Portfolio lang={lang} content={getContent(lang)} />;
}
