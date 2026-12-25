import { useEffect, useMemo, useState } from "react";
import type { ChangeEvent } from "react";
import exifr from "exifr";
import { Upload } from "lucide-react";
import { formatBytes, loadImageUrl } from "./mediaHelpers";
import { CopyIconButton, ErrorPanel, OutputPanel, PaneHeader, footerClass } from "./ToolControls";

interface BasicInfo {
  name: string;
  type: string;
  size: number;
  width: number;
  height: number;
}

function flatten(value: unknown, prefix = "", out: Record<string, string> = {}): Record<string, string> {
  if (!value || typeof value !== "object") return out;
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (item === null || item === undefined) continue;
    const label = prefix ? `${prefix}.${key}` : key;
    if (item instanceof Date) {
      out[label] = item.toISOString();
    } else if (typeof item === "object" && !Array.isArray(item)) {
      if (ArrayBuffer.isView(item)) {
        out[label] = `[${item.byteLength} bytes]`;
      } else {
        flatten(item, label, out);
      }
    } else if (Array.isArray(item)) {
      out[label] = item
        .map((entry) => {
          if (entry instanceof Date) return entry.toISOString();
          if (entry && typeof entry === "object") return JSON.stringify(entry);
          return String(entry);
        })
        .join(", ");
    } else if (typeof item === "string" || typeof item === "number" || typeof item === "boolean") {
      const text = String(item);
      out[label] = text.length > 240 ? `${text.slice(0, 240)}…` : text;
    }
  }
  return out;
}

export function ExifViewer() {
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<BasicInfo | null>(null);
  const [rows, setRows] = useState<[string, string][]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : ""), [file]);
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (!next) return;
    if (!next.type.startsWith("image/") && !/\.(jpe?g|tiff?|heic|heif|png|webp|avif)$/i.test(next.name)) {
      setFile(null);
      setInfo(null);
      setRows([]);
      setError("Choose an image file. Supported types: JPEG, TIFF, HEIC, PNG, WebP and AVIF.");
      return;
    }
    setFile(next);
    setInfo(null);
    setRows([]);
    setError(null);
  };

  useEffect(() => {
    if (!file) return;
    let active = true;
    setBusy(true);
    const url = URL.createObjectURL(file);
    (async () => {
      try {
        const img = await loadImageUrl(url);
        if (!active) return;
        setInfo({
          name: file.name,
          type: file.type || "unknown",
          size: file.size,
          width: img.naturalWidth,
          height: img.naturalHeight,
        });
        const parsed: unknown = await exifr.parse(file, true);
        if (!active) return;
        const flat = parsed ? flatten(parsed) : {};
        setRows(Object.entries(flat).sort(([a], [b]) => a.localeCompare(b)));
      } catch {
        if (active) {
          setRows([]);
          setError("No EXIF data was found in this image, or this file type is not supported.");
        }
      } finally {
        if (active) setBusy(false);
        URL.revokeObjectURL(url);
      }
    })();
    return () => {
      active = false;
    };
  }, [file]);

  const json = useMemo(() => {
    if (rows.length === 0) return "";
    return JSON.stringify(Object.fromEntries(rows), null, 2);
  }, [rows]);

  const basic = info
    ? [
        `File: ${info.name}`,
        `Type: ${info.type}`,
        `Size: ${formatBytes(info.size)}`,
        `Dimensions: ${info.width} × ${info.height} px`,
      ].join("\n")
    : "No image chosen.";

  const gps = rows.find(([key]) => key === "latitude") && rows.find(([key]) => key === "longitude")
    ? (() => {
        const lat = rows.find(([key]) => key === "latitude")?.[1] ?? "";
        const lon = rows.find(([key]) => key === "longitude")?.[1] ?? "";
        return { lat, lon, map: `https://www.openstreetmap.org/?mlat=${encodeURIComponent(lat)}&mlon=${encodeURIComponent(lon)}#map=15/${encodeURIComponent(lat)}/${encodeURIComponent(lon)}` };
      })()
    : null;

  const summary = [
    "Camera:",
    ...rows.filter(([key]) => ["Make", "Model", "LensModel", "DateTimeOriginal"].includes(key)).map(([key, value]) => `  ${key}: ${value}`),
    gps ? `GPS: ${gps.lat}, ${gps.lon}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/10 px-4 py-2 text-xs font-semibold text-white/70 transition hover:border-white/25 hover:text-white">
          <Upload className="h-3.5 w-3.5" /> Choose image
          <input type="file" accept="image/*" className="hidden" onChange={onFile} />
        </label>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label="Image">
            <CopyIconButton text={basic} title="Copy image info" />
          </PaneHeader>
          <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 md:h-96">
            {!file ? (
              <div className="flex h-full items-center justify-center">
                <p className="font-mono text-xs leading-relaxed text-white/35">
                  Choose an image from your device to read its metadata and EXIF data.
                </p>
              </div>
            ) : (
              <>
                <div className="flex min-h-40 items-center justify-center overflow-hidden rounded-lg bg-[#0d1012] p-3">
                  <img src={previewUrl} alt="Image preview" className="max-h-56 max-w-full object-contain" />
                </div>
                <p className="mt-4 whitespace-pre-line font-mono text-[11px] leading-relaxed text-white/65">{basic}</p>
                {gps && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] text-white/65">GPS: {gps.lat}, {gps.lon}</span>
                    <a
                      href={gps.map}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-[11px] text-[#ffad6c] underline underline-offset-2 hover:text-white"
                    >
                      Open map
                    </a>
                  </div>
                )}
                <p className="mt-3 text-xs leading-relaxed text-white/40">
                  The image stays on your device. EXIF data is read in your browser.
                </p>
              </>
            )}
          </div>
        </div>

        <div>
          <PaneHeader label={rows.length > 0 ? `Metadata (${rows.length})` : "Metadata"}>
            <CopyIconButton text={json || summary} title="Copy metadata as JSON" />
          </PaneHeader>
          {error ? (
            <div className="h-72 md:h-96">
              <ErrorPanel message={error} height="h-full" />
            </div>
          ) : (
            <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 md:h-96">
              {!file ? (
                <div className="flex h-full items-center justify-center">
                  <p className="font-mono text-xs text-white/25">EXIF fields appear here.</p>
                </div>
              ) : busy ? (
                <div className="flex h-full items-center justify-center">
                  <p className="font-mono text-xs text-white/50">Reading metadata…</p>
                </div>
              ) : rows.length === 0 ? (
                <div className="flex h-full items-center justify-center">
                  <p className="font-mono text-xs text-white/45">No EXIF data found in this image.</p>
                </div>
              ) : (
                <>
                  <p className="mb-3 text-xs leading-relaxed text-white/45">
                    Sorted by field name. Camera values, dates, GPS coordinates and file structure are shown below.
                  </p>
                  <OutputPanel height="h-auto max-h-64">{json}</OutputPanel>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <p className={footerClass}>Images never leave your device · EXIF data is read in your browser</p>
    </div>
  );
}
