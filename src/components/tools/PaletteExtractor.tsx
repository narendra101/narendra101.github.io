import { useEffect, useMemo, useState } from "react";
import type { ChangeEvent } from "react";
import { Sparkles, Upload } from "lucide-react";
import { extractPalette, paletteCss } from "./palette";
import { formatBytes, loadImageUrl, makeSampleImageFile } from "./mediaHelpers";
import { ActionButton, CopyIconButton, ErrorPanel, OptionButton, OutputPanel, PaneHeader, accentOf, footerClass } from "./ToolControls";

interface ImageMeta {
  name: string;
  width: number;
  height: number;
  bytes: number;
}

export function PaletteExtractor({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [file, setFile] = useState<File | null>(null);
  const [meta, setMeta] = useState<ImageMeta | null>(null);
  const [pixels, setPixels] = useState<Uint8ClampedArray | null>(null);
  const [count, setCount] = useState(6);
  const [error, setError] = useState<string | null>(null);

  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : ""), [file]);
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (next) {
      setError(null);
      setFile(next);
    }
  };

  const useSample = async () => {
    try {
      setError(null);
      setFile(await makeSampleImageFile());
    } catch (err) {
      setError(err instanceof Error ? err.message : "The sample image could not be made.");
    }
  };

  useEffect(() => {
    if (!file) {
      setPixels(null);
      setMeta(null);
      return;
    }
    let active = true;
    const url = URL.createObjectURL(file);
    (async () => {
      try {
        const img = await loadImageUrl(url);
        if (!active) return;
        const scale = Math.min(1, 128 / Math.max(img.naturalWidth, img.naturalHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) throw new Error("Your browser cannot read the image pixels.");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        if (!active) return;
        setMeta({ name: file.name, width: img.naturalWidth, height: img.naturalHeight, bytes: file.size });
        setPixels(data);
        setError(null);
      } catch (err) {
        if (!active) return;
        setPixels(null);
        setMeta(null);
        setError(err instanceof Error ? err.message : "The image could not be read.");
      } finally {
        URL.revokeObjectURL(url);
      }
    })();
    return () => {
      active = false;
    };
  }, [file]);

  const swatches = useMemo(() => (pixels ? extractPalette(pixels, count) : []), [pixels, count]);
  const css = paletteCss(swatches);
  const hexList = swatches.map((swatch) => swatch.hex).join("\n");

  const info = meta
    ? [`Image: ${meta.name}`, `Size: ${meta.width} × ${meta.height} px`, `File size: ${formatBytes(meta.bytes)}`, `Colors: ${count}`].join("\n")
    : "No image chosen.";

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/10 px-4 py-2 text-xs font-semibold text-white/70 transition hover:border-white/25 hover:text-white">
          <Upload className="h-3.5 w-3.5" /> Choose image
          <input type="file" accept="image/*" className="hidden" onChange={onFile} />
        </label>
        <ActionButton onClick={() => { void useSample(); }}>
          <Sparkles className="h-3.5 w-3.5" /> Sample image
        </ActionButton>
        <span className="ml-1 font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Colors</span>
        {[4, 6, 8].map((value) => (
          <OptionButton key={value} active={count === value} accent={accent} onClick={() => setCount(value)}>
            {value}
          </OptionButton>
        ))}
        <CopyButtonWrapper text={hexList} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label="Image">
            <CopyIconButton text={info} title="Copy image info" />
          </PaneHeader>
          {error ? (
            <ErrorPanel message={error} />
          ) : (
            <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 md:h-96">
              {!file ? (
                <div className="flex h-full items-center justify-center">
                  <p className="font-mono text-xs leading-relaxed text-white/35">
                    Choose an image from your device, or press “Sample image” to try the tool.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex min-h-40 items-center justify-center overflow-hidden rounded-lg bg-[#0d1012] p-3">
                    <img src={previewUrl} alt="Image preview" className="max-h-56 max-w-full object-contain" />
                  </div>
                  <p className="mt-4 font-mono text-[11px] text-white/65">
                    {meta?.name} · {meta ? `${meta.width} × ${meta.height} px · ${formatBytes(meta.bytes)}` : "reading…"}
                  </p>
                  <p className="mt-3 text-xs leading-relaxed text-white/40">
                    The tool reads a small copy of the image and picks the main color groups. The image stays on your device.
                  </p>
                </>
              )}
            </div>
          )}
        </div>

        <div>
          <PaneHeader label="Palette">
            <CopyIconButton text={css} title="Copy CSS variables" />
          </PaneHeader>
          <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 md:h-96">
            {!pixels ? (
              <div className="flex h-full items-center justify-center">
                <p className="font-mono text-xs text-white/25">The main colors appear here.</p>
              </div>
            ) : (
              <>
                <div className="mb-4 grid grid-cols-2 gap-3">
                  {swatches.map((swatch, index) => (
                    <div key={`${swatch.hex}-${index}`} className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.02]">
                      <div className="h-16 w-full" style={{ backgroundColor: swatch.hex }} aria-hidden="true" />
                      <div className="flex items-center justify-between gap-2 px-3 py-2">
                        <div>
                          <p className="font-mono text-xs uppercase text-white/85">{swatch.hex}</p>
                          <p className="font-mono text-[10px] text-white/40">{Math.round(swatch.share * 100)}% of pixels</p>
                        </div>
                        <CopyIconButton text={swatch.hex} title={`Copy ${swatch.hex}`} />
                      </div>
                    </div>
                  ))}
                </div>
                <p className="mb-2 font-mono text-[10px] uppercase tracking-[.16em] text-white/40">CSS variables</p>
                <OutputPanel height="h-32">{css}</OutputPanel>
              </>
            )}
          </div>
        </div>
      </div>

      <p className={footerClass}>Runs in your browser · Uses a small copy of the image for speed</p>
    </div>
  );
}

function CopyButtonWrapper({ text }: { text: string }) {
  return (
    <span className="ml-auto inline-flex items-center gap-2">
      <CopyIconButton text={text} title="Copy all HEX values" />
    </span>
  );
}
