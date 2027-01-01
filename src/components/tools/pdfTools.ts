import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export interface PageRange {
  start: number;
  end: number;
  label: string;
}

export interface PageRangeResult {
  ranges: PageRange[];
  error: string | null;
}

export function parsePageRanges(input: string, pageCount: number): PageRangeResult {
  if (pageCount < 1) return { ranges: [], error: "The PDF has no pages." };
  const text = input.trim();
  if (!text) {
    return {
      ranges: [{ start: 1, end: pageCount, label: pageCount === 1 ? "1" : `1-${pageCount}` }],
      error: null,
    };
  }
  const ranges: PageRange[] = [];
  for (const rawPart of text.split(",")) {
    const part = rawPart.trim();
    if (!part) return { ranges: [], error: "There is an empty part in the list. Use a comma between page numbers." };
    const match = part.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match) return { ranges: [], error: `"${part}" is not valid. Use page numbers like 1-3, 5.` };
    const start = Number(match[1]);
    const end = match[2] === undefined ? start : Number(match[2]);
    if (start < 1) return { ranges: [], error: "Page numbers start at 1." };
    if (start > end) return { ranges: [], error: `The range "${part}" starts after it ends.` };
    if (end > pageCount) {
      return { ranges: [], error: `The range "${part}" goes past the last page (${pageCount}).` };
    }
    ranges.push({ start, end, label: start === end ? String(start) : `${start}-${end}` });
  }
  return { ranges, error: null };
}

export async function loadPdf(bytes: ArrayBuffer | Uint8Array): Promise<PDFDocument> {
  try {
    return await PDFDocument.load(bytes, { ignoreEncryption: true });
  } catch {
    throw new Error("This file is not a valid PDF, or it is damaged.");
  }
}

export async function pdfPageCount(bytes: ArrayBuffer | Uint8Array): Promise<number> {
  const doc = await loadPdf(bytes);
  return doc.getPageCount();
}

export async function mergePdfBuffers(buffers: ArrayBuffer[]): Promise<Uint8Array> {
  if (buffers.length < 2) throw new Error("Add at least two PDF files to merge.");
  const out = await PDFDocument.create();
  for (const buffer of buffers) {
    const doc = await loadPdf(buffer);
    const pages = await out.copyPages(doc, doc.getPageIndices());
    for (const page of pages) out.addPage(page);
  }
  if (out.getPageCount() === 0) throw new Error("No pages were found in these PDF files.");
  return out.save();
}

export async function extractPages(bytes: ArrayBuffer, start: number, end: number): Promise<Uint8Array> {
  const source = await loadPdf(bytes);
  const pageCount = source.getPageCount();
  if (start < 1 || end < start || end > pageCount) {
    throw new Error(`Use page numbers from 1 to ${pageCount}.`);
  }
  const out = await PDFDocument.create();
  const indices: number[] = [];
  for (let page = start; page <= end; page++) indices.push(page - 1);
  const pages = await out.copyPages(source, indices);
  for (const page of pages) out.addPage(page);
  return out.save();
}

export async function makeSamplePdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const colors = [rgb(0.98, 0.45, 0.15), rgb(0.23, 0.51, 0.96), rgb(0.13, 0.7, 0.45)];
  for (let i = 0; i < 3; i++) {
    const page = doc.addPage([420, 595]);
    page.drawRectangle({ x: 0, y: 495, width: 420, height: 100, color: colors[i] });
    page.drawText(`Sample PDF page ${i + 1}`, { x: 36, y: 530, size: 22, font, color: rgb(1, 1, 1) });
    page.drawCircle({ x: 210, y: 300, size: 90, color: colors[i], opacity: 0.25 });
    page.drawRectangle({ x: 130, y: 230, width: 160, height: 140, color: colors[i], opacity: 0.18 });
    page.drawText("Made in your browser. No upload.", { x: 36, y: 60, size: 12, font, color: rgb(0.1, 0.1, 0.1) });
  }
  return doc.save();
}
