// Everything the resume screens need from Reactive Resume, and PDF.js to show the pages.
export { getDocument, GlobalWorkerOptions } from "pdfjs-dist/legacy/build/pdf.mjs";
export { getFontList, getFontDisplayName } from "@reactive-resume/fonts";
export { getResumeSectionTitle } from "@reactive-resume/pdf/section-title";
export { compileStylesheet } from "@reactive-resume/resume/stylesheet";
export { lintResumeForAts } from "@reactive-resume/resume/ats";
export { buildMarkdown } from "@reactive-resume/resume/markdown";
export { entryHeaderOf, pageMarginsOf, parseResumeData, setPageMargins } from "@reactive-resume/schema/resume/data";
export { dateFormatChoices, dateFormatOf, setDateFormat } from "@reactive-resume/schema/resume/dates";
export { defaultResumeData } from "@reactive-resume/schema/resume/default";
export { templateLayouts } from "@reactive-resume/schema/templates";
export { supportedLocales } from "@reactive-resume/utils/locale";

export const loadIcons = async (): Promise<Record<string, string>> => (await import("@reactive-resume/pdf/icons")).default;
export const loadWord = () => import("@reactive-resume/docx");
