import { createResumePdfBlob } from "@reactive-resume/pdf/browser";

// Draws resumes away from the page, one at a time, so typing stays smooth.
self.onmessage = async ({ data: { id, data, template, preview } }) => {
  try {
    let map, lost: string[] = [];
    const blob = await createResumePdfBlob({
      data, template, previewOnly: preview, renderOptions: { includeCoverLetterHeader: true },
      onPageMap: (found) => { map = found; },
      onLostCharacters: (found) => { lost = found; },
    });
    const pdf = await blob.arrayBuffer();
    self.postMessage({ id, pdf, map, lost }, { transfer: [pdf] });
  } catch (error) {
    self.postMessage({ id, error: String((error as Error)?.message ?? error) });
  }
};
