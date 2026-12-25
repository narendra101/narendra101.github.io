import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, PointerEvent as ReactPointerEvent } from "react";
import { Download, FlipHorizontal, FlipVertical, RotateCcw, RotateCw, Sparkles, Undo2, Upload } from "lucide-react";
import { downloadBlob, formatBytes, loadImageUrl, makeSampleImageFile } from "./mediaHelpers";
import { ActionButton, CopyIconButton, ErrorPanel, PaneHeader, footerClass } from "./ToolControls";

interface Work {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}

interface Crop {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Draft {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export function ImageEditor() {
  const [file, setFile] = useState<File | null>(null);
  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [work, setWork] = useState<Work | null>(null);
  const [crop, setCrop] = useState<Crop>({ x: 0, y: 0, w: 0, h: 0 });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const resultRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  const loadFile = (next: File) => {
    setFile(next);
    setRotation(0);
    setFlipH(false);
    setFlipV(false);
    setError(null);
  };

  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (next) loadFile(next);
  };

  const useSample = async () => {
    try {
      loadFile(await makeSampleImageFile());
    } catch (err) {
      setError(err instanceof Error ? err.message : "The sample image could not be made.");
    }
  };

  useEffect(() => {
    if (!file) {
      setWork(null);
      setCrop({ x: 0, y: 0, w: 0, h: 0 });
      setError(null);
      return;
    }
    let active = true;
    const url = URL.createObjectURL(file);
    (async () => {
      try {
        const img = await loadImageUrl(url);
        if (!active) return;
        const swap = rotation === 90 || rotation === 270;
        const canvas = document.createElement("canvas");
        canvas.width = swap ? img.naturalHeight : img.naturalWidth;
        canvas.height = swap ? img.naturalWidth : img.naturalHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Your browser cannot draw images.");
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate((rotation * Math.PI) / 180);
        ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
        ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
        setWork({ canvas, width: canvas.width, height: canvas.height });
        setCrop({ x: 0, y: 0, w: canvas.width, h: canvas.height });
        setError(null);
      } catch (err) {
        if (!active) return;
        setWork(null);
        setError(err instanceof Error ? err.message : "The image could not be opened.");
      } finally {
        URL.revokeObjectURL(url);
      }
    })();
    return () => {
      active = false;
    };
  }, [file, rotation, flipH, flipV]);

  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas || !work) return;
    canvas.width = work.width;
    canvas.height = work.height;
    const ctx = canvas.getContext("2d");
    if (ctx) ctx.drawImage(work.canvas, 0, 0);
  }, [work]);

  useEffect(() => {
    const canvas = resultRef.current;
    if (!canvas || !work || crop.w < 1 || crop.h < 1) return;
    canvas.width = crop.w;
    canvas.height = crop.h;
    const ctx = canvas.getContext("2d");
    if (ctx) ctx.drawImage(work.canvas, crop.x, crop.y, crop.w, crop.h, 0, 0, crop.w, crop.h);
  }, [work, crop]);

  const updateCrop = (patch: Partial<Crop>) => {
    if (!work) return;
    const next = { ...crop, ...patch };
    next.w = Math.max(1, Math.min(work.width, Math.round(next.w)));
    next.h = Math.max(1, Math.min(work.height, Math.round(next.h)));
    next.x = Math.max(0, Math.min(work.width - next.w, Math.round(next.x)));
    next.y = Math.max(0, Math.min(work.height - next.h, Math.round(next.y)));
    setCrop(next);
  };

  const workPoint = (clientX: number, clientY: number) => {
    const rect = overlayRef.current?.getBoundingClientRect();
    if (!rect || !work) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(work.width, ((clientX - rect.left) / rect.width) * work.width)),
      y: Math.max(0, Math.min(work.height, ((clientY - rect.top) / rect.height) * work.height)),
    };
  };

  const onDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!work) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = workPoint(event.clientX, event.clientY);
    drag.current = point;
    setDraft({ x0: point.x, y0: point.y, x1: point.x, y1: point.y });
  };

  const onMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag.current || !work) return;
    const point = workPoint(event.clientX, event.clientY);
    setDraft({ x0: drag.current.x, y0: drag.current.y, x1: point.x, y1: point.y });
  };

  const onUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag.current || !work) return;
    const point = workPoint(event.clientX, event.clientY);
    const x = Math.min(drag.current.x, point.x);
    const y = Math.min(drag.current.y, point.y);
    const w = Math.abs(point.x - drag.current.x);
    const h = Math.abs(point.y - drag.current.y);
    drag.current = null;
    setDraft(null);
    if (w >= 4 && h >= 4) updateCrop({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });
  };

  const resetAll = () => {
    setRotation(0);
    setFlipH(false);
    setFlipV(false);
    if (work) setCrop({ x: 0, y: 0, w: work.width, h: work.height });
  };

  const download = () => {
    if (!work || !file || crop.w < 1 || crop.h < 1) return;
    const canvas = document.createElement("canvas");
    canvas.width = crop.w;
    canvas.height = crop.h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(work.canvas, crop.x, crop.y, crop.w, crop.h, 0, 0, crop.w, crop.h);
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, `${file.name.replace(/\.[^.]+$/, "") || "image"}-edited.png`);
    }, "image/png");
  };

  const settings = file
    ? [
        `File: ${file.name}`,
        `Size: ${formatBytes(file.size)}`,
        `Rotation: ${rotation}°`,
        `Flip: ${[flipH ? "horizontal" : "", flipV ? "vertical" : ""].filter(Boolean).join(" and ") || "none"}`,
        `Crop: x ${crop.x}, y ${crop.y}, ${crop.w} × ${crop.h} px`,
      ].join("\n")
    : "No image chosen.";

  const summary = work
    ? ["Result: PNG", `Size: ${crop.w} × ${crop.h} px`, `Crop: x ${crop.x}, y ${crop.y}`].join("\n")
    : "";

  const selection = draft
    ? {
        x: Math.min(draft.x0, draft.x1),
        y: Math.min(draft.y0, draft.y1),
        w: Math.abs(draft.x1 - draft.x0),
        h: Math.abs(draft.y1 - draft.y0),
      }
    : crop;
  const pct = (value: number, total: number) => `${(value / total) * 100}%`;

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
        <ActionButton onClick={() => setRotation((value) => (value + 270) % 360)} disabled={!work} title="Rotate 90° left">
          <RotateCcw className="h-3.5 w-3.5" /> Left
        </ActionButton>
        <ActionButton onClick={() => setRotation((value) => (value + 90) % 360)} disabled={!work} title="Rotate 90° right">
          <RotateCw className="h-3.5 w-3.5" /> Right
        </ActionButton>
        <ActionButton onClick={() => setFlipH((value) => !value)} disabled={!work} title="Flip horizontal">
          <FlipHorizontal className="h-3.5 w-3.5" /> Flip X
        </ActionButton>
        <ActionButton onClick={() => setFlipV((value) => !value)} disabled={!work} title="Flip vertical">
          <FlipVertical className="h-3.5 w-3.5" /> Flip Y
        </ActionButton>
        <ActionButton onClick={resetAll} disabled={!work} title="Reset all changes">
          <Undo2 className="h-3.5 w-3.5" /> Reset
        </ActionButton>
        <ActionButton onClick={download} disabled={!work} className="ml-auto" title="Download the changed image as PNG">
          <Download className="h-3.5 w-3.5" /> Download
        </ActionButton>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label="Original and crop">
            <CopyIconButton text={settings} title="Copy settings" />
          </PaneHeader>
          {error ? (
            <ErrorPanel message={error} />
          ) : (
            <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 md:h-96">
              <div className="flex min-h-40 items-center justify-center">
                {!work ? (
                  <p className="font-mono text-xs leading-relaxed text-white/35">
                    Choose an image from your device, or press “Sample image” to try the tool.
                  </p>
                ) : (
                  <div className="relative inline-block overflow-hidden rounded-md">
                    <canvas ref={previewRef} className="block max-h-56 max-w-full" />
                    <div
                      ref={overlayRef}
                      className="absolute inset-0 cursor-crosshair touch-none"
                      onPointerDown={onDown}
                      onPointerMove={onMove}
                      onPointerUp={onUp}
                      onPointerCancel={onUp}
                      aria-label="Crop area. Drag to select a new crop."
                    >
                      <div
                        className="pointer-events-none absolute border border-white/90"
                        style={{
                          left: pct(selection.x, work.width),
                          top: pct(selection.y, work.height),
                          width: pct(Math.max(selection.w, 1), work.width),
                          height: pct(Math.max(selection.h, 1), work.height),
                          boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.55)",
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
              {work && (
                <>
                  <p className="mt-3 text-center font-mono text-[10px] text-white/40">Drag on the image to select a crop area.</p>
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {([
                      ["X", "x"],
                      ["Y", "y"],
                      ["Width", "w"],
                      ["Height", "h"],
                    ] as [string, keyof Crop][]).map(([label, key]) => (
                      <label key={key} className="block">
                        <span className="mb-1 block font-mono text-[10px] uppercase tracking-[.16em] text-white/40">{label}</span>
                        <input
                          type="number"
                          min={key === "x" || key === "y" ? 0 : 1}
                          max={key === "w" ? work.width : key === "h" ? work.height : undefined}
                          value={crop[key]}
                          onChange={(event) => updateCrop({ [key]: Number(event.target.value) || 0 } as Partial<Crop>)}
                          aria-label={`Crop ${label}`}
                          className="w-full rounded-lg border border-white/10 bg-black/40 px-2 py-1.5 font-mono text-xs text-white/85 outline-none transition focus:border-white/25"
                        />
                      </label>
                    ))}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] text-white/40">
                      {file?.name} · {formatBytes(file?.size ?? 0)} · rotation {rotation}°
                    </span>
                    <ActionButton onClick={() => updateCrop({ x: 0, y: 0, w: work.width, h: work.height })}>
                      Full image
                    </ActionButton>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <div>
          <PaneHeader label="Result">
            <CopyIconButton text={summary} title="Copy result info" />
          </PaneHeader>
          <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 md:h-96">
            {!work ? (
              <div className="flex h-full items-center justify-center">
                <p className="font-mono text-xs text-white/25">The changed image appears here.</p>
              </div>
            ) : (
              <>
                <div className="flex min-h-40 items-center justify-center rounded-lg bg-[#0d1012] p-3">
                  <canvas ref={resultRef} className="block max-h-56 max-w-full object-contain" />
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-white/65">
                  <span>{crop.w} × {crop.h} px</span>
                  <span>PNG</span>
                  <span>x {crop.x}, y {crop.y}</span>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-white/40">
                  The right side shows only the crop area. Rotation and flip apply before the crop. The image stays on your device.
                </p>
              </>
            )}
          </div>
        </div>
      </div>

      <p className={footerClass}>Images never leave your device · PNG output</p>
    </div>
  );
}
