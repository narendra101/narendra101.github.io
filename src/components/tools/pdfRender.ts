import * as pdfjs from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const STANDARD_FONTS_URL = "/pdfjs/standard_fonts/";

export interface RenderOptions {
  scale: number;
  format: "image/png" | "image/jpeg";
  quality?: number;
  maxPages?: number;
}

export interface RenderedPage {
  page: number;
  url: string;
  blob: Blob;
  width: number;
  height: number;
}

export interface RenderOutput {
  pages: RenderedPage[];
  total: number;
}

export function pdfErrorMessage(err: unknown): string {
  const name = (err as { name?: string } | null)?.name;
  if (name === "PasswordException") return "This PDF is locked with a password. Remove the password first.";
  if (name === "InvalidPDFException") return "This file is not a valid PDF, or it is damaged.";
  const message = err instanceof Error ? err.message : "";
  if (/worker|fetch|import/i.test(message)) return "The PDF renderer could not start. Reload the page and try again.";
  return message || "This PDF could not be rendered. Check that the file is a valid PDF.";
}

export async function renderPdfPages(
  bytes: Uint8Array,
  options: RenderOptions,
  onPage?: (current: number, total: number) => void,
): Promise<RenderOutput> {
  const data = new Uint8Array(bytes);
  const loadingTask = pdfjs.getDocument({ data, standardFontDataUrl: STANDARD_FONTS_URL });
  const doc = await loadingTask.promise;
  const total = doc.numPages;
  const limit = Math.min(total, options.maxPages ?? total);
  const pages: RenderedPage[] = [];
  try {
    for (let n = 1; n <= limit; n++) {
      onPage?.(n, total);
      const page = await doc.getPage(n);
      const viewport = page.getViewport({ scale: options.scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      await page.render({ canvas, viewport, intent: "print" }).promise;
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, options.format, options.quality ?? 0.92),
      );
      if (!blob) throw new Error("This page could not be made into an image.");
      pages.push({
        page: n,
        url: URL.createObjectURL(blob),
        blob,
        width: canvas.width,
        height: canvas.height,
      });
      page.cleanup();
    }
  } finally {
    await loadingTask.destroy();
  }
  return { pages, total };
}
