import { exportToCanvas } from "@excalidraw/excalidraw";
import type { AppState, BinaryFiles } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawFrameLikeElement, NonDeleted } from "@excalidraw/excalidraw/element/types";

function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function canvasPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Could not render a frame.")), "image/png"));
}

export async function exportFrames(
  format: "pdf" | "pptx",
  elements: readonly ExcalidrawElement[],
  appState: AppState,
  files: BinaryFiles,
) {
  const visible = elements.filter((element): element is NonDeleted<ExcalidrawElement> => !element.isDeleted);
  const frames = visible.filter((element): element is NonDeleted<ExcalidrawFrameLikeElement> => element.type === "frame" || element.type === "magicframe");
  if (!frames.length) throw new Error("Add a frame before exporting.");
  const render = async (frame: NonDeleted<ExcalidrawFrameLikeElement>) => {
    const canvas = await exportToCanvas({
      elements: visible, appState, files, exportingFrame: frame, exportPadding: 0,
      maxWidthOrHeight: 4096,
    });
    return canvas;
  };
  if (format === "pdf") {
    const { PDFDocument } = await import("pdf-lib");
    const pdf = await PDFDocument.create();
    for (const frame of frames) {
      const canvas = await render(frame);
      const image = await pdf.embedPng(await (await canvasPng(canvas)).arrayBuffer());
      const scale = Math.min(1, 14400 / Math.max(frame.width, frame.height));
      const width = Math.max(1, frame.width * scale);
      const height = Math.max(1, frame.height * scale);
      pdf.addPage([width, height]).drawImage(image, { x: 0, y: 0, width, height });
    }
    const bytes = await pdf.save();
    saveFile(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }), "drawing-frames.pdf");
  } else {
    const { default: PptxGenJS } = await import("pptxgenjs");
    const ppt = new PptxGenJS();
    ppt.layout = "LAYOUT_WIDE";
    for (const frame of frames) {
      const canvas = await render(frame);
      const slide = ppt.addSlide();
      const ratio = Math.min(13.333 / canvas.width, 7.5 / canvas.height);
      const w = canvas.width * ratio;
      const h = canvas.height * ratio;
      slide.addImage({ data: canvas.toDataURL("image/png"), x: (13.333 - w) / 2, y: (7.5 - h) / 2, w, h });
    }
    await ppt.writeFile({ fileName: "drawing-frames.pptx" });
  }
}
