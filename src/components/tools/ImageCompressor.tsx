import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { Download, Sparkles, Upload } from "lucide-react";
import { ActionButton, CopyIconButton, ErrorPanel, OptionButton, PaneHeader, accentOf, footerClass } from "./ToolControls";

type Format = "image/jpeg" | "image/webp" | "image/png";

const FORMATS: { type: Format; label: string; ext: string }[] = [
  { type: "image/jpeg", label: "JPEG", ext: "jpg" },
  { type: "image/webp", label: "WebP", ext: "webp" },
  { type: "image/png", label: "PNG", ext: "png" },
];

const WIDTHS: { value: number; label: string }[] = [
  { value: 0, label: "Original" },
  { value: 1920, label: "1920 px" },
  { value: 1280, label: "1280 px" },
  { value: 800, label: "800 px" },
  { value: 400, label: "400 px" },
];

interface Result {
  url: string;
  blob: Blob;
  width: number;
  height: number;
  origWidth: number;
  origHeight: number;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const miniToggle = (active: boolean) =>
  "rounded-full border px-3 py-2 text-xs font-semibold transition " +
  (active ? "border-white/40 bg-white/10 text-white" : "border-white/10 text-white/60 hover:border-white/25 hover:text-white");

export function ImageCompressor({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [file, setFile] = useState<File | null>(null);
  const [maxWidth, setMaxWidth] = useState(0);
  const [format, setFormat] = useState<Format>("image/jpeg");
  const [quality, setQuality] = useState(80);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!file) {
      setResult(null);
      setError(null);
      setBusy(false);
      return;
    }
    let active = true;
    let objectUrl = "";
    setBusy(true);
    (async () => {
      try {
        const bitmap = await createImageBitmap(file);
        const origWidth = bitmap.width;
        const origHeight = bitmap.height;
        const scale = maxWidth > 0 && origWidth > maxWidth ? maxWidth / origWidth : 1;
        const width = Math.max(1, Math.round(origWidth * scale));
        const height = Math.max(1, Math.round(origHeight * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Your browser cannot draw this image.");
        if (format === "image/jpeg") {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, width, height);
        }
        ctx.drawImage(bitmap, 0, 0, width, height);
        bitmap.close();
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, format, quality / 100));
        if (!blob) throw new Error("The image cannot be saved in this format. Try JPEG, WebP or PNG.");
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setResult({ url: objectUrl, blob, width, height, origWidth, origHeight });
        setError(null);
      } catch (err) {
        if (!active) return;
        setResult(null);
        setError(err instanceof Error ? err.message : "The image could not be changed. Check that the file is a valid image.");
      } finally {
        if (active) setBusy(false);
      }
    })();
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file, maxWidth, format, quality]);

  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (!next) return;
    setFile(next);
    setMaxWidth(0);
    setQuality(80);
    setFormat(next.type === "image/png" ? "image/png" : "image/jpeg");
  };

  const useSample = async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 1600;
    canvas.height = 1000;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const gradient = ctx.createLinearGradient(0, 0, 1600, 1000);
    gradient.addColorStop(0, "#ffad6c");
    gradient.addColorStop(1, "#3b82f6");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1600, 1000);
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath();
    ctx.arc(800, 500, 240, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#101113";
    ctx.font = "bold 90px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Sample", 800, 530);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.95));
    if (!blob) return;
    setFile(new File([blob], "sample-image.jpg", { type: "image/jpeg" }));
    setMaxWidth(0);
    setQuality(80);
    setFormat("image/jpeg");
  };

  const ext = FORMATS.find((item) => item.type === format)?.ext ?? "img";
  const baseName = file ? file.name.replace(/\.[^.]+$/, "") || "image" : "image";

  const download = () => {
    if (!result || !file) return;
    const link = document.createElement("a");
    link.href = result.url;
    link.download = `${baseName}.${ext}`;
    link.click();
  };

  const settings = file
    ? [
        `File: ${file.name}`,
        `Type: ${file.type || "unknown"}`,
        `Size: ${formatBytes(file.size)}`,
        `Max width: ${maxWidth === 0 ? "original" : `${maxWidth} px`}`,
        `Format: ${ext.toUpperCase()}`,
        `Quality: ${format === "image/png" ? "not used for PNG" : `${quality}%`}`,
      ].join("\n")
    : "No image chosen.";

  const saved = file && result ? Math.round((1 - result.blob.size / file.size) * 100) : 0;
  const summary = file && result
    ? [
        `File: ${baseName}.${ext}`,
        `Before: ${formatBytes(file.size)} (${result.origWidth} × ${result.origHeight})`,
        `After: ${formatBytes(result.blob.size)} (${result.width} × ${result.height})`,
        saved >= 0 ? `Smaller by ${saved}%` : `Larger by ${Math.abs(saved)}%`,
      ].join("\n")
    : "";

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/10 px-4 py-2 text-xs font-semibold text-white/70 transition hover:border-white/25 hover:text-white">
          <Upload className="h-3.5 w-3.5" /> Choose image
          <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={onFile} />
        </label>
        <ActionButton onClick={() => { void useSample(); }}>
          <Sparkles className="h-3.5 w-3.5" /> Sample image
        </ActionButton>
        <ActionButton onClick={download} disabled={!result} className="ml-auto" title="Download the changed image">
          <Download className="h-3.5 w-3.5" /> Download
        </ActionButton>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label="Settings">
            <CopyIconButton text={settings} title="Copy settings" />
          </PaneHeader>
          <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-5 md:h-96">
            {!file ? (
              <p className="font-mono text-xs leading-relaxed text-white/35">
                Choose an image from your device, or press “Sample image” to try the tool.
              </p>
            ) : (
              <>
                <p className="mb-4 break-all font-mono text-xs text-white/70">
                  {file.name} · {formatBytes(file.size)} · {result ? `${result.origWidth} × ${result.origHeight}` : "reading…"}
                </p>

                <p className="mb-2 font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Max width</p>
                <div className="mb-5 flex flex-wrap gap-2">
                  {WIDTHS.map((item) => (
                    <button key={item.value} type="button" onClick={() => setMaxWidth(item.value)} aria-pressed={maxWidth === item.value} className={miniToggle(maxWidth === item.value)}>
                      {item.label}
                    </button>
                  ))}
                </div>

                <p className="mb-2 font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Format</p>
                <div className="mb-5 flex flex-wrap gap-2">
                  {FORMATS.map((item) => (
                    <OptionButton key={item.type} active={format === item.type} accent={accent} onClick={() => setFormat(item.type)}>
                      {item.label}
                    </OptionButton>
                  ))}
                </div>

                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Quality</span>
                  <span className="font-mono text-xs text-white/80">{format === "image/png" ? "not used" : `${quality}%`}</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={95}
                  step={5}
                  value={quality}
                  onChange={(event) => setQuality(Number(event.target.value))}
                  disabled={format === "image/png"}
                  aria-label="Quality"
                  className="w-full cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                  style={{ accentColor: accent }}
                />
                <p className="mt-4 text-xs leading-relaxed text-white/40">
                  The image stays on your device. JPEG removes transparency and adds a white background. PNG ignores the quality value.
                </p>
              </>
            )}
          </div>
        </div>

        <div>
          <PaneHeader label="Result">
            <CopyIconButton text={summary} title="Copy result info" />
          </PaneHeader>
          {error ? (
            <ErrorPanel message={error} />
          ) : (
            <div className="flex h-72 flex-col overflow-hidden rounded-xl border border-white/10 bg-black/40 md:h-96">
              {!file || !result ? (
                <div className="flex flex-1 items-center justify-center p-4">
                  <p className="font-mono text-xs text-white/25">{busy ? "Working…" : "The changed image appears here."}</p>
                </div>
              ) : (
                <>
                  <div className="flex flex-1 items-center justify-center overflow-hidden bg-[#0d1012] p-3">
                    <img src={result.url} alt="Changed image preview" className={`max-h-full max-w-full object-contain transition ${busy ? "opacity-50" : ""}`} />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 py-3 font-mono text-[11px] text-white/65">
                    <span>{formatBytes(file.size)} → {formatBytes(result.blob.size)}</span>
                    <span>{result.width} × {result.height}</span>
                    <span className={saved >= 0 ? "text-emerald-300" : "text-amber-300"}>
                      {saved >= 0 ? `${saved}% smaller` : `${Math.abs(saved)}% larger`}
                    </span>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <p className={footerClass}>Images never leave your device · Runs in your browser</p>
    </div>
  );
}
