import { useEffect, useState } from "react";
import type { ChangeEvent } from "react";
import { Download, Sparkles, Upload } from "lucide-react";
import { makeSamplePdf, pdfPageCount } from "./pdfTools";
import { pdfErrorMessage, renderPdfPages } from "./pdfRender";
import type { RenderedPage } from "./pdfRender";
import { downloadBlob, formatBytes } from "./mediaHelpers";
import { ActionButton, CopyIconButton, ErrorPanel, OptionButton, PaneHeader, accentOf, footerClass } from "./ToolControls";

const MAX_PAGES = 50;

interface PdfInfo {
  name: string;
  bytes: Uint8Array;
  size: number;
  pages: number;
}

const SCALES = [
  { value: 1, label: "1×" },
  { value: 1.5, label: "1.5×" },
  { value: 2, label: "2×" },
];

const FORMATS = [
  { value: "image/png" as const, label: "PNG", ext: "png" },
  { value: "image/jpeg" as const, label: "JPEG", ext: "jpg" },
];

export function PdfToImage({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [info, setInfo] = useState<PdfInfo | null>(null);
  const [scale, setScale] = useState(1.5);
  const [format, setFormat] = useState<"image/png" | "image/jpeg">("image/png");
  const [pages, setPages] = useState<RenderedPage[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!info) {
      setPages([]);
      setBusy(false);
      setProgress(null);
      return;
    }
    let active = true;
    let local: RenderedPage[] = [];
    setBusy(true);
    setError(null);
    setProgress(null);
    setPages([]);
    (async () => {
      try {
        const result = await renderPdfPages(
          info.bytes,
          { scale, format, maxPages: MAX_PAGES },
          (current, total) => {
            if (active) setProgress({ current, total });
          },
        );
        local = result.pages;
        if (active) setPages(result.pages);
        else result.pages.forEach((page) => URL.revokeObjectURL(page.url));
      } catch (err) {
        if (active) setError(pdfErrorMessage(err));
      } finally {
        if (active) setBusy(false);
      }
    })();
    return () => {
      active = false;
      local.forEach((page) => URL.revokeObjectURL(page.url));
    };
  }, [info, scale, format]);

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (!file) return;
    try {
      setError(null);
      const buffer = await file.arrayBuffer();
      const count = await pdfPageCount(buffer);
      if (count === 0) throw new Error("The PDF has no pages.");
      setInfo({ name: file.name, bytes: new Uint8Array(buffer), size: file.size, pages: count });
    } catch (err) {
      setInfo(null);
      setError(err instanceof Error ? err.message : "This file is not a valid PDF, or it is damaged.");
    }
  };

  const useSample = async () => {
    try {
      setError(null);
      const bytes = await makeSamplePdf();
      const count = await pdfPageCount(bytes);
      setInfo({ name: "sample.pdf", bytes, size: bytes.length, pages: count });
    } catch (err) {
      setError(err instanceof Error ? err.message : "The sample PDF could not be made.");
    }
  };

  const ext = FORMATS.find((item) => item.value === format)?.ext ?? "png";
  const baseName = info ? info.name.replace(/\.[^.]+$/, "") || "page" : "page";

  const settings = info
    ? [
        `File: ${info.name}`,
        `Pages: ${info.pages}`,
        `Size: ${formatBytes(info.size)}`,
        `Scale: ${scale}×`,
        `Format: ${format === "image/png" ? "PNG" : "JPEG"}`,
      ].join("\n")
    : "No PDF chosen.";

  const summary = pages.length > 0
    ? pages
        .map((page) => `Page ${page.page}: ${page.width} × ${page.height} px, ${formatBytes(page.blob.size)}`)
        .join("\n")
    : "";

  const renderError = error && !info ? error : null;
  const pdfError = error && info ? error : null;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/10 px-4 py-2 text-xs font-semibold text-white/70 transition hover:border-white/25 hover:text-white">
          <Upload className="h-3.5 w-3.5" /> Choose PDF
          <input type="file" accept="application/pdf,.pdf" className="hidden" onChange={(event) => { void onFile(event); }} />
        </label>
        <ActionButton onClick={() => { void useSample(); }}>
          <Sparkles className="h-3.5 w-3.5" /> Sample PDF
        </ActionButton>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label="Settings">
            <CopyIconButton text={settings} title="Copy settings" />
          </PaneHeader>
          <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-5 md:h-96">
            {!info ? (
              <p className="font-mono text-xs leading-relaxed text-white/35">
                Choose a PDF file, or press “Sample PDF” to try the tool. Every page becomes one image.
              </p>
            ) : (
              <>
                <p className="mb-5 break-all font-mono text-xs text-white/70">
                  {info.name} · {info.pages} page{info.pages === 1 ? "" : "s"} · {formatBytes(info.size)}
                </p>

                <p className="mb-2 font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Scale</p>
                <div className="mb-5 flex flex-wrap gap-2">
                  {SCALES.map((item) => (
                    <OptionButton key={item.value} active={scale === item.value} accent={accent} onClick={() => setScale(item.value)}>
                      {item.label}
                    </OptionButton>
                  ))}
                </div>

                <p className="mb-2 font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Image format</p>
                <div className="mb-5 flex flex-wrap gap-2">
                  {FORMATS.map((item) => (
                    <OptionButton key={item.value} active={format === item.value} accent={accent} onClick={() => setFormat(item.value)}>
                      {item.label}
                    </OptionButton>
                  ))}
                </div>

                <p className="text-xs leading-relaxed text-white/40">
                  Higher scale makes sharper and larger images. PNG is lossless. JPEG is smaller for pages with photos.
                  Up to {MAX_PAGES} pages are rendered. The PDF stays on your device.
                </p>
              </>
            )}
          </div>
        </div>

        <div>
          <PaneHeader label={pages.length > 0 ? `Pages (${pages.length})` : "Pages"}>
            <CopyIconButton text={summary} title="Copy page info" />
          </PaneHeader>
          {renderError ? (
            <ErrorPanel message={renderError} />
          ) : pdfError ? (
            <ErrorPanel message={pdfError} />
          ) : (
            <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 md:h-96">
              {!info ? (
                <div className="flex h-full items-center justify-center">
                  <p className="font-mono text-xs text-white/25">The page images appear here.</p>
                </div>
              ) : busy && pages.length === 0 ? (
                <div className="flex h-full items-center justify-center">
                  <p className="font-mono text-xs text-white/50">
                    {progress ? `Rendering page ${progress.current} of ${Math.min(progress.total, MAX_PAGES)}…` : "Opening the PDF…"}
                  </p>
                </div>
              ) : (
                <>
                  {info.pages > MAX_PAGES && (
                    <p className="mb-3 font-mono text-[10px] uppercase tracking-[.14em] text-amber-300">
                      Showing the first {MAX_PAGES} of {info.pages} pages.
                    </p>
                  )}
                  <div className="grid gap-3">
                    {pages.map((page) => (
                      <div key={page.page} className="rounded-xl border border-white/[.08] bg-white/[0.02] p-3">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <div>
                            <p className="font-mono text-xs text-white/85">Page {page.page}</p>
                            <p className="font-mono text-[10px] text-white/40">
                              {page.width} × {page.height} px · {formatBytes(page.blob.size)}
                            </p>
                          </div>
                          <ActionButton
                            onClick={() => downloadBlob(page.blob, `${baseName}-page-${page.page}.${ext}`)}
                            title={`Download page ${page.page}`}
                          >
                            <Download className="h-3.5 w-3.5" /> Download
                          </ActionButton>
                        </div>
                        <div className="flex justify-center overflow-hidden rounded-lg bg-[#0d1012] p-2">
                          <img src={page.url} alt={`Page ${page.page}`} className="max-h-48 max-w-full object-contain" />
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <p className={footerClass}>PDF files never leave your device · Runs in your browser</p>
    </div>
  );
}
