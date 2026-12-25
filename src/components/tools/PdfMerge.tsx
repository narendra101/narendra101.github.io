import { useState } from "react";
import type { ChangeEvent } from "react";
import { ArrowDown, ArrowUp, Download, FilePlus2, Scissors, Sparkles, Upload, X } from "lucide-react";
import { extractPages, makeSamplePdf, mergePdfBuffers, parsePageRanges, pdfPageCount } from "./pdfTools";
import { downloadBlob, formatBytes } from "./mediaHelpers";
import { ActionButton, CopyIconButton, ErrorPanel, OptionButton, PaneHeader, accentOf, footerClass } from "./ToolControls";

type Mode = "merge" | "split";

interface PdfItem {
  id: string;
  name: string;
  bytes: ArrayBuffer;
  pages: number;
}

interface MergedResult {
  blob: Blob;
  pages: number;
}

interface SplitPart {
  label: string;
  blob: Blob;
  pages: number;
}

function toPdfBlob(bytes: Uint8Array): Blob {
  const copy = new Uint8Array(bytes);
  return new Blob([copy.buffer], { type: "application/pdf" });
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes);
  return copy.buffer;
}

let nextId = 0;
function makeId(): string {
  nextId += 1;
  return `pdf-${nextId}`;
}

export function PdfMerge({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [mode, setMode] = useState<Mode>("merge");
  const [items, setItems] = useState<PdfItem[]>([]);
  const [rangesText, setRangesText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [merged, setMerged] = useState<MergedResult | null>(null);
  const [parts, setParts] = useState<SplitPart[] | null>(null);

  const splitItem = items[0] ?? null;
  const liveRanges = mode === "split" && splitItem ? parsePageRanges(rangesText, splitItem.pages) : null;

  const switchMode = (next: Mode) => {
    setMode(next);
    setItems([]);
    setRangesText("");
    setMerged(null);
    setParts(null);
    setError(null);
  };

  const addFiles = async (files: File[], multiple: boolean) => {
    if (files.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const added: PdfItem[] = [];
      const messages: string[] = [];
      for (const file of files.slice(0, multiple ? 20 : 1)) {
        try {
          const buffer = await file.arrayBuffer();
          const pages = await pdfPageCount(buffer);
          if (pages === 0) {
            messages.push(`${file.name}: the PDF has no pages.`);
            continue;
          }
          added.push({ id: makeId(), name: file.name, bytes: buffer, pages });
        } catch (err) {
          messages.push(`${file.name}: ${err instanceof Error ? err.message : "not a valid PDF."}`);
        }
      }
      if (messages.length > 0) setError(messages.join(" "));
      if (added.length > 0) {
        setItems((old) => (multiple ? [...old, ...added] : added));
        setMerged(null);
        setParts(null);
      }
    } finally {
      setBusy(false);
    }
  };

  const onMergeFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files ? Array.from(event.target.files) : [];
    event.target.value = "";
    void addFiles(files, true);
  };

  const onSplitFile = (event: ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files ? Array.from(event.target.files) : [];
    event.target.value = "";
    void addFiles(files, false);
  };

  const moveItem = (index: number, delta: number) => {
    setItems((old) => {
      const target = index + delta;
      if (target < 0 || target >= old.length) return old;
      const next = old.slice();
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    setMerged(null);
  };

  const removeItem = (id: string) => {
    setItems((old) => old.filter((item) => item.id !== id));
    setMerged(null);
    setParts(null);
  };

  const useSample = async () => {
    setError(null);
    try {
      const bytes = await makeSamplePdf();
      const pages = await pdfPageCount(bytes);
      if (mode === "merge") {
        setItems([
          { id: makeId(), name: "sample-a.pdf", bytes: toArrayBuffer(bytes), pages },
          { id: makeId(), name: "sample-b.pdf", bytes: toArrayBuffer(bytes), pages },
        ]);
      } else {
        setItems([{ id: makeId(), name: "sample.pdf", bytes: toArrayBuffer(bytes), pages }]);
        setRangesText("1-2, 3");
      }
      setMerged(null);
      setParts(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The sample PDF could not be made.");
    }
  };

  const doMerge = async () => {
    if (items.length < 2) {
      setError("Add at least two PDF files to merge.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const bytes = await mergePdfBuffers(items.map((item) => item.bytes));
      const pages = await pdfPageCount(bytes);
      setMerged({ blob: toPdfBlob(bytes), pages });
    } catch (err) {
      setMerged(null);
      setError(err instanceof Error ? err.message : "The PDF files could not be merged.");
    } finally {
      setBusy(false);
    }
  };

  const doSplit = async () => {
    const item = items[0];
    if (!item) {
      setError("Choose a PDF file first.");
      return;
    }
    const parsed = parsePageRanges(rangesText, item.pages);
    if (parsed.error) {
      setError(parsed.error);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const out: SplitPart[] = [];
      for (const range of parsed.ranges) {
        const bytes = await extractPages(item.bytes, range.start, range.end);
        out.push({ label: range.label, blob: toPdfBlob(bytes), pages: range.end - range.start + 1 });
      }
      setParts(out);
    } catch (err) {
      setParts(null);
      setError(err instanceof Error ? err.message : "The PDF could not be split.");
    } finally {
      setBusy(false);
    }
  };

  const leftText = mode === "merge"
    ? [
        "Mode: Merge",
        `Files (${items.length}):`,
        ...items.map((item, index) => `${index + 1}. ${item.name} (${item.pages} pages, ${formatBytes(item.bytes.byteLength)})`),
      ].join("\n")
    : splitItem
      ? [
          "Mode: Split",
          `File: ${splitItem.name} (${splitItem.pages} pages)`,
          `Pages: ${rangesText.trim() || "all pages"}`,
        ].join("\n")
      : "Mode: Split\nNo file chosen.";

  const rightText = mode === "merge"
    ? merged
      ? `merged.pdf\nPages: ${merged.pages}\nSize: ${formatBytes(merged.blob.size)}`
      : ""
    : parts
      ? parts
          .map((part) => `pages-${part.label}.pdf — ${part.pages} page${part.pages === 1 ? "" : "s"}, ${formatBytes(part.blob.size)}`)
          .join("\n")
      : "";

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <OptionButton active={mode === "merge"} accent={accent} onClick={() => switchMode("merge")}>Merge</OptionButton>
        <OptionButton active={mode === "split"} accent={accent} onClick={() => switchMode("split")}>Split</OptionButton>
        <ActionButton onClick={() => { void useSample(); }}>
          <Sparkles className="h-3.5 w-3.5" /> Sample PDF
        </ActionButton>
        {mode === "merge" ? (
          <ActionButton onClick={() => { void doMerge(); }} disabled={items.length < 2 || busy} className="ml-auto">
            <FilePlus2 className="h-3.5 w-3.5" /> {busy ? "Working…" : "Merge PDFs"}
          </ActionButton>
        ) : (
          <ActionButton
            onClick={() => { void doSplit(); }}
            disabled={!splitItem || busy || Boolean(liveRanges?.error)}
            className="ml-auto"
          >
            <Scissors className="h-3.5 w-3.5" /> {busy ? "Working…" : "Split PDF"}
          </ActionButton>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label={mode === "merge" ? "Files to merge" : "PDF and pages"}>
            <CopyIconButton text={leftText} title="Copy settings" />
          </PaneHeader>
          <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-5 md:h-96">
            {mode === "merge" ? (
              <>
                <label className="mb-4 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/10 px-4 py-2 text-xs font-semibold text-white/70 transition hover:border-white/25 hover:text-white">
                  <Upload className="h-3.5 w-3.5" /> Add PDF files
                  <input type="file" accept="application/pdf,.pdf" multiple className="hidden" onChange={onMergeFiles} />
                </label>
                {items.length === 0 ? (
                  <p className="font-mono text-xs leading-relaxed text-white/35">
                    Add two or more PDF files, or press “Sample PDF”. Each file becomes one block of pages.
                  </p>
                ) : (
                  <div className="grid gap-2">
                    {items.map((item, index) => (
                      <div key={item.id} className="flex items-center gap-2 rounded-xl border border-white/[.08] bg-white/[0.02] px-3 py-2.5">
                        <span className="w-4 shrink-0 font-mono text-xs text-white/35">{index + 1}</span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-mono text-xs text-white/85">{item.name}</p>
                          <p className="font-mono text-[10px] text-white/40">
                            {item.pages} page{item.pages === 1 ? "" : "s"} · {formatBytes(item.bytes.byteLength)}
                          </p>
                        </div>
                        <button type="button" onClick={() => moveItem(index, -1)} disabled={index === 0} aria-label={`Move ${item.name} up`} className="rounded-lg border border-white/10 p-1.5 text-white/60 transition hover:border-white/25 hover:text-white disabled:opacity-25">
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button type="button" onClick={() => moveItem(index, 1)} disabled={index === items.length - 1} aria-label={`Move ${item.name} down`} className="rounded-lg border border-white/10 p-1.5 text-white/60 transition hover:border-white/25 hover:text-white disabled:opacity-25">
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button type="button" onClick={() => removeItem(item.id)} aria-label={`Remove ${item.name}`} className="rounded-lg border border-white/10 p-1.5 text-white/60 transition hover:border-rose-400/40 hover:text-rose-300">
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <p className="mt-4 text-xs leading-relaxed text-white/40">
                  The merge uses the page order above. All files stay on your device.
                </p>
              </>
            ) : (
              <>
                <label className="mb-4 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/10 px-4 py-2 text-xs font-semibold text-white/70 transition hover:border-white/25 hover:text-white">
                  <Upload className="h-3.5 w-3.5" /> Choose PDF
                  <input type="file" accept="application/pdf,.pdf" className="hidden" onChange={onSplitFile} />
                </label>
                {!splitItem ? (
                  <p className="font-mono text-xs leading-relaxed text-white/35">
                    Choose a PDF file, or press “Sample PDF” to try the tool.
                  </p>
                ) : (
                  <>
                    <div className="mb-5 flex items-center gap-2 rounded-xl border border-white/[.08] bg-white/[0.02] px-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate font-mono text-xs text-white/85">{splitItem.name}</p>
                        <p className="font-mono text-[10px] text-white/40">
                          {splitItem.pages} page{splitItem.pages === 1 ? "" : "s"} · {formatBytes(splitItem.bytes.byteLength)}
                        </p>
                      </div>
                    </div>
                    <label className="block">
                      <span className="mb-2 block font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Pages to extract</span>
                      <input
                        value={rangesText}
                        onChange={(event) => setRangesText(event.target.value)}
                        spellCheck={false}
                        autoComplete="off"
                        aria-label="Pages to extract"
                        placeholder="1-3, 5 (empty = all pages)"
                        className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 font-mono text-xs text-white/85 outline-none transition placeholder:text-white/25 focus:border-white/25"
                      />
                    </label>
                    {liveRanges?.error && <p className="mt-2 text-xs text-rose-300">{liveRanges.error}</p>}
                    {liveRanges && !liveRanges.error && (
                      <p className="mt-2 font-mono text-[10px] uppercase tracking-[.14em] text-white/40">
                        Makes {liveRanges.ranges.length} PDF file{liveRanges.ranges.length === 1 ? "" : "s"}: {liveRanges.ranges.map((range) => range.label).join(", ")}
                      </p>
                    )}
                    <p className="mt-4 text-xs leading-relaxed text-white/40">
                      Use commas and ranges, like 1-3, 5. Each part becomes one PDF with the pages you list. The PDF stays on your device.
                    </p>
                  </>
                )}
              </>
            )}
          </div>
        </div>

        <div>
          <PaneHeader label="Result">
            <CopyIconButton text={rightText} title="Copy result info" />
          </PaneHeader>
          {error ? (
            <div className="h-72 md:h-96">
              <ErrorPanel message={error} height="h-full" />
            </div>
          ) : (
            <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-5 md:h-96">
              {mode === "merge" ? (
                !merged ? (
                  <div className="flex h-full items-center justify-center">
                    <p className="font-mono text-xs text-white/25">
                      {busy ? "Working…" : "Add two or more PDF files, then press Merge PDFs."}
                    </p>
                  </div>
                ) : (
                  <>
                    <p className="mb-1 font-mono text-xs text-white/85">merged.pdf</p>
                    <p className="font-mono text-[11px] text-white/50">
                      {merged.pages} page{merged.pages === 1 ? "" : "s"} · {formatBytes(merged.blob.size)}
                    </p>
                    <div className="mt-4">
                      <ActionButton onClick={() => downloadBlob(merged.blob, "merged.pdf")} title="Download the merged PDF">
                        <Download className="h-3.5 w-3.5" /> Download merged PDF
                      </ActionButton>
                    </div>
                    <p className="mt-4 text-xs leading-relaxed text-white/40">
                      The new PDF has all pages from every file, in the order shown on the left.
                    </p>
                  </>
                )
              ) : !parts ? (
                <div className="flex h-full items-center justify-center">
                  <p className="font-mono text-xs text-white/25">
                    {busy ? "Working…" : "Choose a PDF, set the pages, then press Split PDF."}
                  </p>
                </div>
              ) : (
                <div className="grid gap-2">
                  {parts.map((part) => (
                    <div key={part.label} className="flex items-center justify-between gap-3 rounded-xl border border-white/[.08] bg-white/[0.02] px-4 py-3">
                      <div className="min-w-0">
                        <p className="font-mono text-xs text-white/85">pages-{part.label}.pdf</p>
                        <p className="font-mono text-[10px] text-white/40">
                          {part.pages} page{part.pages === 1 ? "" : "s"} · {formatBytes(part.blob.size)}
                        </p>
                      </div>
                      <ActionButton onClick={() => downloadBlob(part.blob, `pages-${part.label}.pdf`)} title={`Download pages ${part.label}`}>
                        <Download className="h-3.5 w-3.5" /> Download
                      </ActionButton>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <p className={footerClass}>PDF files never leave your device · Runs in your browser</p>
    </div>
  );
}
