import { useEffect, useMemo, useState } from "react";
import type { ChangeEvent } from "react";
import { Download, Sparkles, Trash2, Upload } from "lucide-react";
import { MIME_EXT, base64FromDataUrl, dataUrlBytes, parseBase64Image } from "./base64Image";
import { downloadBlob, formatBytes, loadImageUrl } from "./mediaHelpers";
import { ActionButton, CopyButton, CopyIconButton, ErrorPanel, OptionButton, PaneHeader, accentOf, footerClass } from "./ToolControls";

type Mode = "encode" | "decode";

function makeSampleDataUrl(): string {
  const canvas = document.createElement("canvas");
  canvas.width = 240;
  canvas.height = 160;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const gradient = ctx.createLinearGradient(0, 0, 240, 160);
  gradient.addColorStop(0, "#ffad6c");
  gradient.addColorStop(1, "#3b82f6");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 240, 160);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 30px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Sample", 120, 92);
  return canvas.toDataURL("image/png");
}

function mimeOfDataUrl(dataUrl: string): string {
  const match = dataUrl.match(/^data:([^;,]+)/i);
  return match ? match[1].toLowerCase() : "";
}

export function ImageBase64({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [mode, setMode] = useState<Mode>("encode");

  const [encoded, setEncoded] = useState<{ dataUrl: string; name: string } | null>(null);
  const [encodedDims, setEncodedDims] = useState<{ w: number; h: number } | null>(null);
  const [encodeError, setEncodeError] = useState<string | null>(null);

  const [decodeInput, setDecodeInput] = useState("");
  const [decodeDims, setDecodeDims] = useState<{ w: number; h: number } | null>(null);

  const decoded = useMemo(() => parseBase64Image(decodeInput), [decodeInput]);
  useEffect(() => {
    setDecodeDims(null);
  }, [decoded.dataUrl]);

  const applyDataUrl = (dataUrl: string, name: string) => {
    if (!dataUrl.startsWith("data:image/")) {
      setEncoded(null);
      setEncodeError("Choose an image file. The file type is not an image.");
      return;
    }
    setEncoded({ dataUrl, name });
    setEncodedDims(null);
    setEncodeError(null);
    void loadImageUrl(dataUrl)
      .then((img) => setEncodedDims({ w: img.naturalWidth, h: img.naturalHeight }))
      .catch(() => setEncodedDims(null));
  };

  const onEncodeFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/") && !/\.(svg|png|jpe?g|gif|webp|bmp|ico)$/i.test(file.name)) {
      setEncoded(null);
      setEncodeError("Choose an image file. Supported types: PNG, JPEG, GIF, WebP, SVG, BMP and ICO.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") applyDataUrl(reader.result, file.name);
    };
    reader.onerror = () => {
      setEncoded(null);
      setEncodeError("The file could not be read.");
    };
    reader.readAsDataURL(file);
  };

  const useSampleEncode = () => {
    const dataUrl = makeSampleDataUrl();
    if (dataUrl) applyDataUrl(dataUrl, "sample-image.png");
  };

  const useSampleDecode = () => {
    const dataUrl = makeSampleDataUrl();
    if (dataUrl) setDecodeInput(dataUrl);
  };

  const encodeRows = useMemo(() => {
    if (!encoded) return [];
    const raw = base64FromDataUrl(encoded.dataUrl);
    return [
      { label: "Data URL", value: encoded.dataUrl },
      { label: "Raw Base64", value: raw },
      { label: "HTML tag", value: `<img src="${encoded.dataUrl}" alt="${encoded.name}" />` },
      { label: "CSS background", value: `background-image: url("${encoded.dataUrl}");` },
      { label: "Markdown", value: `![${encoded.name}](${encoded.dataUrl})` },
    ];
  }, [encoded]);

  const encodeInfo = encoded
    ? [
        `File: ${encoded.name}`,
        `Type: ${mimeOfDataUrl(encoded.dataUrl)}`,
        encodedDims ? `Size: ${encodedDims.w} × ${encodedDims.h} px` : "",
        `Image bytes: ${formatBytes(dataUrlBytes(encoded.dataUrl))}`,
        `Base64 length: ${base64FromDataUrl(encoded.dataUrl).length} characters`,
      ]
        .filter(Boolean)
        .join("\n")
    : "No image chosen.";

  const decodeInfo = decoded.dataUrl
    ? [
        `Type: ${decoded.mime}`,
        `Image bytes: ${formatBytes(decoded.bytes)}`,
        decodeDims ? `Size: ${decodeDims.w} × ${decodeDims.h} px` : "",
      ]
        .filter(Boolean)
        .join("\n")
    : "";

  const downloadDecoded = () => {
    if (!decoded.dataUrl) return;
    const ext = MIME_EXT[decoded.mime] ?? "img";
    void fetch(decoded.dataUrl)
      .then((response) => response.blob())
      .then((blob) => downloadBlob(blob, `image.${ext}`))
      .catch(() => undefined);
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <OptionButton active={mode === "encode"} accent={accent} onClick={() => setMode("encode")}>Image → Base64</OptionButton>
        <OptionButton active={mode === "decode"} accent={accent} onClick={() => setMode("decode")}>Base64 → Image</OptionButton>
        {mode === "encode" ? (
          <>
            <ActionButton onClick={useSampleEncode}>
              <Sparkles className="h-3.5 w-3.5" /> Sample
            </ActionButton>
            <ActionButton onClick={() => { setEncoded(null); setEncodeError(null); setEncodedDims(null); }} disabled={!encoded && !encodeError}>
              <Trash2 className="h-3.5 w-3.5" /> Clear
            </ActionButton>
          </>
        ) : (
          <>
            <ActionButton onClick={useSampleDecode}>
              <Sparkles className="h-3.5 w-3.5" /> Sample
            </ActionButton>
            <ActionButton onClick={() => setDecodeInput("")} disabled={!decodeInput}>
              <Trash2 className="h-3.5 w-3.5" /> Clear
            </ActionButton>
          </>
        )}
      </div>

      {mode === "encode" ? (
        <>
          <div className="mb-3 flex flex-wrap gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/10 px-4 py-2 text-xs font-semibold text-white/70 transition hover:border-white/25 hover:text-white">
              <Upload className="h-3.5 w-3.5" /> Choose image
              <input type="file" accept="image/*" className="hidden" onChange={onEncodeFile} />
            </label>
            <CopyButton text={encoded?.dataUrl ?? ""} label="Copy data URL" />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <PaneHeader label="Image">
                <CopyIconButton text={encodeInfo} title="Copy image info" />
              </PaneHeader>
              {encodeError ? (
                <div className="h-72 md:h-96">
                  <ErrorPanel message={encodeError} height="h-full" />
                </div>
              ) : (
                <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 md:h-96">
                  {!encoded ? (
                    <div className="flex h-full items-center justify-center">
                      <p className="font-mono text-xs leading-relaxed text-white/35">
                        Choose an image from your device, or press “Sample” to try the tool.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="flex min-h-40 items-center justify-center overflow-hidden rounded-lg bg-[#0d1012] p-3">
                        <img src={encoded.dataUrl} alt="Encoded image preview" className="max-h-56 max-w-full object-contain" />
                      </div>
                      <p className="mt-4 whitespace-pre-line font-mono text-[11px] leading-relaxed text-white/65">{encodeInfo}</p>
                    </>
                  )}
                </div>
              )}
            </div>

            <div>
              <PaneHeader label="Base64 and snippets">
                <CopyIconButton text={encoded?.dataUrl ?? ""} title="Copy data URL" />
              </PaneHeader>
              <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 md:h-96">
                {encodeRows.length === 0 ? (
                  <div className="flex h-full items-center justify-center">
                    <p className="font-mono text-xs text-white/25">The Base64 text and ready-to-use snippets appear here.</p>
                  </div>
                ) : (
                  <div className="grid gap-2">
                    {encodeRows.map((row) => (
                      <div key={row.label} className="flex items-center justify-between gap-3 rounded-xl border border-white/[.08] bg-white/[0.02] px-4 py-3">
                        <div className="min-w-0">
                          <p className="font-mono text-[10px] uppercase tracking-[.16em] text-white/40">{row.label}</p>
                          <p className="mt-1 truncate font-mono text-xs text-white/75" title="Press Copy to get the full text.">{row.value}</p>
                        </div>
                        <CopyIconButton text={row.value} title={`Copy ${row.label}`} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <PaneHeader label="Data URL or Base64 text">
              <CopyIconButton text={decodeInput} title="Copy input" />
            </PaneHeader>
            <textarea
              value={decodeInput}
              onChange={(event) => setDecodeInput(event.target.value)}
              spellCheck={false}
              aria-label="Data URL or Base64 text"
              placeholder="Paste data:image/png;base64,... or raw Base64 image text"
              className="h-72 w-full resize-y rounded-xl border border-white/10 bg-black/40 p-4 font-mono text-xs leading-relaxed text-white/85 outline-none transition placeholder:text-white/25 focus:border-white/25 md:h-96"
            />
          </div>

          <div>
            <PaneHeader label="Image">
              <CopyIconButton text={decodeInfo} title="Copy image info" />
            </PaneHeader>
            {decoded.error ? (
              <div className="h-72 md:h-96">
                <ErrorPanel message={decoded.error} height="h-full" />
              </div>
            ) : (
              <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 md:h-96">
                {!decoded.dataUrl ? (
                  <div className="flex h-full items-center justify-center">
                    <p className="font-mono text-xs text-white/25">The image appears here as you paste.</p>
                  </div>
                ) : (
                  <>
                    <div className="flex min-h-40 items-center justify-center overflow-hidden rounded-lg bg-[#0d1012] p-3">
                      <img
                        key={decoded.dataUrl.slice(0, 80) + decoded.dataUrl.length}
                        src={decoded.dataUrl}
                        alt="Decoded image preview"
                        onLoad={(event) => setDecodeDims({ w: event.currentTarget.naturalWidth, h: event.currentTarget.naturalHeight })}
                        className="max-h-56 max-w-full object-contain"
                      />
                    </div>
                    <p className="mt-4 whitespace-pre-line font-mono text-[11px] leading-relaxed text-white/65">{decodeInfo}</p>
                    <div className="mt-3">
                      <ActionButton onClick={downloadDecoded} title="Download the decoded image">
                        <Download className="h-3.5 w-3.5" /> Download image
                      </ActionButton>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <p className={footerClass}>Images never leave your device · Runs in your browser</p>
    </div>
  );
}
