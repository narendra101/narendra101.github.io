import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Check, Copy, Download, Search, X } from "lucide-react";
import type { Mode } from "./types";

export function Modal({
  open,
  onClose,
  title,
  children,
  width = "max-w-md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  width?: string;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    const focusable = () => Array.from(dialog?.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    ) ?? []).filter((el) => el.getClientRects().length > 0);
    (focusable()[0] ?? dialog)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeRef.current();
      } else if (e.key === "Tab") {
        const items = focusable();
        const first = items[0];
        const last = items[items.length - 1];
        if (!first) {
          e.preventDefault();
          dialog?.focus();
        } else if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      if (previous?.isConnected) previous.focus();
    };
  }, [open]);
  if (!open) return null;
  return (
    <div
      className="absolute inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-black/65 p-4 pt-[7vh] backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className={`ds-pop w-full ${width} rounded-2xl border border-white/10 bg-[#11141b] shadow-2xl`}>
        <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
          <h2 id={titleId} className="text-sm font-semibold tracking-tight text-white">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-white/50 transition hover:bg-white/10 hover:text-white" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="ds-scroll max-h-[72vh] overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

export type ExportFormat = "png" | "jpeg" | "webp" | "svg" | "json" | "gif" | "spritesheet" | "webm";

export interface ExportSettings {
  format: ExportFormat;
  scale: number;
  quality: number;
  transparent: boolean;
  includeRaster: boolean;
  includeObjects: boolean;
  applyPhoto: boolean;
}

const FORMAT_OPTIONS: { id: ExportFormat; label: string; note: string }[] = [
  { id: "png", label: "PNG", note: "Lossless image" },
  { id: "jpeg", label: "JPEG", note: "Small photo file" },
  { id: "webp", label: "WebP", note: "Small modern image" },
  { id: "svg", label: "SVG", note: "Vector + optional raster" },
  { id: "gif", label: "GIF", note: "Pixel frames animation" },
  { id: "spritesheet", label: "Sprite sheet", note: "All pixel frames in one PNG" },
  { id: "webm", label: "WebM", note: "Motion timeline video" },
  { id: "json", label: "Project", note: "Editable project file" },
];

const selectClass =
  "w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-xs text-white/85 outline-none transition focus:border-white/25";
const labelClass = "mb-1.5 block font-mono text-[10px] uppercase tracking-[.14em] text-white/40";

export function ExportDialog({
  open,
  onClose,
  mode,
  width,
  height,
  frameCount,
  docBg,
  onExport,
  onCopy,
}: {
  open: boolean;
  onClose: () => void;
  mode: Mode;
  width: number;
  height: number;
  frameCount: number;
  docBg: string;
  onExport: (settings: ExportSettings) => void;
  onCopy: (settings: ExportSettings) => void;
}) {
  const [settings, setSettings] = useState<ExportSettings>({
    format: "png",
    scale: 1,
    quality: 0.92,
    transparent: false,
    includeRaster: true,
    includeObjects: true,
    applyPhoto: false,
  });

  useEffect(() => {
    if (!open) return;
    setSettings({
      format: "png",
      scale: 1,
      quality: 0.92,
      transparent: docBg === "transparent",
      includeRaster: true,
      includeObjects: true,
      applyPhoto: mode === "photo",
    });
  }, [open, mode, docBg]);

  const update = (patch: Partial<ExportSettings>) => setSettings((prev) => ({ ...prev, ...patch }));
  const isRaster = settings.format === "png" || settings.format === "jpeg" || settings.format === "webp";
  const isPixelFormat = settings.format === "gif" || settings.format === "spritesheet";
  const hasScale = isRaster || settings.format === "svg" || isPixelFormat || settings.format === "webm";
  const outW = Math.max(1, Math.round(width * settings.scale));
  const outH = Math.max(1, Math.round(height * settings.scale));

  return (
    <Modal open={open} onClose={onClose} title="Export" width="max-w-lg">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {FORMAT_OPTIONS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => update({ format: item.id })}
            className={
              "rounded-xl border px-3 py-2 text-left transition " +
              (settings.format === item.id
                ? "border-orange-400/70 bg-orange-400/10 text-white"
                : "border-white/10 bg-white/[0.02] text-white/70 hover:border-white/20 hover:text-white")
            }
          >
            <span className="block text-xs font-semibold">{item.label}</span>
            <span className="mt-0.5 block text-[10px] leading-snug text-white/40">{item.note}</span>
          </button>
        ))}
      </div>

      {settings.format === "gif" && frameCount < 2 && (
        <p className="mt-3 rounded-lg border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-[11px] text-amber-200/85">
          GIF uses the Pixel workspace frames. It will export {frameCount} frame — add frames in Pixel mode for animation.
        </p>
      )}
      {settings.format === "webm" && mode !== "motion" && (
        <p className="mt-3 rounded-lg border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-[11px] text-amber-200/85">
          WebM records the Motion timeline. Add keyframes in the Motion workspace first.
        </p>
      )}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {hasScale && (
          <div>
            <span className={labelClass}>Scale</span>
            <div className="flex gap-1.5">
              {[0.5, 1, 2, 4].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => update({ scale: value })}
                  className={
                    "flex-1 rounded-lg border px-2 py-1.5 font-mono text-[11px] transition " +
                    (settings.scale === value
                      ? "border-orange-400/70 bg-orange-400/15 text-orange-100"
                      : "border-white/10 bg-black/30 text-white/60 hover:border-white/25 hover:text-white")
                  }
                >
                  {value}×
                </button>
              ))}
            </div>
            {(isRaster || settings.format === "svg") && (
              <p className="mt-1.5 font-mono text-[10px] text-white/35">
                Output: {outW} × {outH} px
              </p>
            )}
          </div>
        )}

        {(settings.format === "jpeg" || settings.format === "webp") && (
          <div>
            <span className={labelClass}>Quality · {Math.round(settings.quality * 100)}%</span>
            <input
              type="range"
              min={0.3}
              max={1}
              step={0.02}
              value={settings.quality}
              onChange={(e) => update({ quality: Number(e.target.value) })}
              className="ds-range mt-3"
            />
          </div>
        )}

        {settings.format === "json" && (
          <p className="text-xs leading-relaxed text-white/50 sm:col-span-2">
            Saves all layers, vector objects, pixel frames, photo settings and motion keyframes in one editable file. Open it later from the menu.
          </p>
        )}

        {settings.format === "spritesheet" && (
          <div className="sm:col-span-2">
            <span className={labelClass}>Frames</span>
            <p className="text-xs text-white/55">{frameCount} frame{frameCount === 1 ? "" : "s"} in one horizontal strip.</p>
          </div>
        )}
      </div>

      {(isRaster || settings.format === "svg") && (
        <div className="mt-4 space-y-2 rounded-xl border border-white/10 bg-white/[0.02] p-3">
          {(settings.format === "png" || settings.format === "webp" || settings.format === "svg") && (
            <label className="flex cursor-pointer items-center gap-2 text-xs text-white/75">
              <input type="checkbox" checked={settings.transparent} onChange={(e) => update({ transparent: e.target.checked })} className="accent-orange-400" />
              Transparent background
            </label>
          )}
          {mode !== "pixel" && (
            <label className="flex cursor-pointer items-center gap-2 text-xs text-white/75">
              <input type="checkbox" checked={settings.includeRaster} onChange={(e) => update({ includeRaster: e.target.checked })} className="accent-orange-400" />
              Include paint layers
            </label>
          )}
          {mode !== "pixel" && (
            <label className="flex cursor-pointer items-center gap-2 text-xs text-white/75">
              <input type="checkbox" checked={settings.includeObjects} onChange={(e) => update({ includeObjects: e.target.checked })} className="accent-orange-400" />
              Include vector objects
            </label>
          )}
          {settings.format === "svg" && (
            <label className="flex cursor-pointer items-center gap-2 text-xs text-white/75">
              <input type="checkbox" checked={settings.includeRaster} onChange={(e) => update({ includeRaster: e.target.checked })} className="accent-orange-400" />
              Embed paint layers in SVG as an image
            </label>
          )}
          <label className="flex cursor-pointer items-center gap-2 text-xs text-white/75">
            <input type="checkbox" checked={settings.applyPhoto} onChange={(e) => update({ applyPhoto: e.target.checked })} className="accent-orange-400" />
            Apply photo adjustments
          </label>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
        {(settings.format === "png" || settings.format === "jpeg" || settings.format === "webp") && (
          <button
            type="button"
            onClick={() => onCopy(settings)}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-4 py-2 text-xs font-semibold text-white/75 transition hover:border-white/25 hover:text-white"
          >
            <Copy className="h-3.5 w-3.5" /> Copy PNG
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            onExport(settings);
            onClose();
          }}
          className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#ffb16f] to-[#f97316] px-5 py-2 text-xs font-bold text-[#16110c] shadow-lg shadow-orange-500/20 transition hover:brightness-110"
        >
          <Download className="h-3.5 w-3.5" /> Download
        </button>
      </div>
    </Modal>
  );
}

export interface DocPreset {
  name: string;
  w: number;
  h: number;
  bg?: string;
}

export const DOC_PRESETS: DocPreset[] = [
  { name: "Art board", w: 1280, h: 800 },
  { name: "Full HD", w: 1920, h: 1080 },
  { name: "Square", w: 1080, h: 1080 },
  { name: "Story 9:16", w: 1080, h: 1920 },
  { name: "A4 page", w: 794, h: 1123 },
  { name: "Comic page", w: 1200, h: 1800 },
  { name: "Pixel 64", w: 64, h: 64, bg: "transparent" },
  { name: "Pixel 128", w: 128, h: 128, bg: "transparent" },
  { name: "Pixel 256", w: 256, h: 256, bg: "transparent" },
];

const inputClass =
  "w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-xs text-white/85 outline-none transition focus:border-white/25";

export function NewDocDialog({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (width: number, height: number, bg: string) => void;
}) {
  const [width, setWidth] = useState(1280);
  const [height, setHeight] = useState(800);
  const [transparent, setTransparent] = useState(false);
  const [bg, setBg] = useState("#ffffff");

  const usePreset = (preset: DocPreset) => {
    setWidth(preset.w);
    setHeight(preset.h);
    if (preset.bg === "transparent") {
      setTransparent(true);
    } else {
      setTransparent(false);
      setBg("#ffffff");
    }
  };

  const valid = width >= 16 && height >= 16 && width <= 4096 && height <= 4096;

  return (
    <Modal open={open} onClose={onClose} title="New document" width="max-w-lg">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {DOC_PRESETS.map((preset) => (
          <button
            key={preset.name}
            type="button"
            onClick={() => usePreset(preset)}
            className="rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2 text-left transition hover:border-orange-400/50 hover:bg-orange-400/[0.06]"
          >
            <span className="block text-xs font-semibold text-white/85">{preset.name}</span>
            <span className="mt-0.5 block font-mono text-[10px] text-white/40">
              {preset.w} × {preset.h}
            </span>
          </button>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <label className="block">
          <span className={labelClass}>Width (px)</span>
          <input type="number" min={16} max={4096} value={width} onChange={(e) => setWidth(Math.round(Number(e.target.value) || 0))} className={inputClass} />
        </label>
        <label className="block">
          <span className={labelClass}>Height (px)</span>
          <input type="number" min={16} max={4096} value={height} onChange={(e) => setHeight(Math.round(Number(e.target.value) || 0))} className={inputClass} />
        </label>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <label className="flex cursor-pointer items-center gap-2 text-xs text-white/75">
          <input type="checkbox" checked={transparent} onChange={(e) => setTransparent(e.target.checked)} className="accent-orange-400" />
          Transparent background
        </label>
        {!transparent && (
          <label className="flex items-center gap-2 text-xs text-white/70">
            Paper color
            <input type="color" value={bg} onChange={(e) => setBg(e.target.value)} className="h-7 w-9 cursor-pointer rounded border border-white/15 bg-transparent p-0.5" />
          </label>
        )}
      </div>
      <div className="mt-5 flex items-center justify-between gap-3">
        <p className="text-[11px] leading-snug text-white/40">This replaces the current document. You can undo it.</p>
        <button
          type="button"
          disabled={!valid}
          onClick={() => {
            onCreate(width, height, transparent ? "transparent" : bg);
            onClose();
          }}
          className="rounded-full bg-gradient-to-r from-[#ffb16f] to-[#f97316] px-5 py-2 text-xs font-bold text-[#16110c] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Create
        </button>
      </div>
    </Modal>
  );
}

export function ResizeDialog({
  open,
  onClose,
  width,
  height,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  width: number;
  height: number;
  onApply: (width: number, height: number) => void;
}) {
  const [w, setW] = useState(width);
  const [h, setH] = useState(height);
  const [lock, setLock] = useState(false);
  const ratio = width / Math.max(1, height);

  useEffect(() => {
    if (!open) return;
    setW(width);
    setH(height);
    setLock(false);
  }, [open, width, height]);

  const valid = w >= 16 && h >= 16 && w <= 4096 && h <= 4096;

  return (
    <Modal open={open} onClose={onClose} title="Resize canvas" width="max-w-md">
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className={labelClass}>Width (px)</span>
          <input
            type="number"
            min={16}
            max={4096}
            value={w}
            onChange={(e) => {
              const next = Math.round(Number(e.target.value) || 0);
              setW(next);
              if (lock) setH(Math.max(16, Math.round(next / ratio)));
            }}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className={labelClass}>Height (px)</span>
          <input
            type="number"
            min={16}
            max={4096}
            value={h}
            onChange={(e) => {
              const next = Math.round(Number(e.target.value) || 0);
              setH(next);
              if (lock) setW(Math.max(16, Math.round(next * ratio)));
            }}
            className={inputClass}
          />
        </label>
      </div>
      <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-white/75">
        <input type="checkbox" checked={lock} onChange={(e) => setLock(e.target.checked)} className="accent-orange-400" />
        Lock aspect ratio
      </label>
      <p className="mt-3 text-[11px] leading-relaxed text-white/40">
        Content stays at the top-left corner. Layers and frames are resized. You can undo this.
      </p>
      <div className="mt-5 flex justify-end">
        <button
          type="button"
          disabled={!valid}
          onClick={() => {
            onApply(w, h);
            onClose();
          }}
          className="rounded-full bg-gradient-to-r from-[#ffb16f] to-[#f97316] px-5 py-2 text-xs font-bold text-[#16110c] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Apply size
        </button>
      </div>
    </Modal>
  );
}

const SHORTCUT_GROUPS: { title: string; items: [string, string][] }[] = [
  {
    title: "Tools",
    items: [
      ["V", "Move / select"],
      ["H or Space", "Hand (pan)"],
      ["B", "Brush / pencil"],
      ["E", "Eraser"],
      ["G", "Paint bucket / fill"],
      ["I", "Eyedropper"],
      ["R", "Shape tool"],
      ["T", "Text"],
      ["P", "Pen"],
      ["L / M", "Lasso / rectangle select"],
    ],
  },
  {
    title: "Edit",
    items: [
      ["Ctrl/⌘ + Z", "Undo"],
      ["Ctrl/⌘ + Shift + Z", "Redo"],
      ["Ctrl/⌘ + C / X / V", "Copy / cut / paste"],
      ["Delete / Backspace", "Clear selection or delete objects"],
      ["Ctrl/⌘ + D", "Duplicate selection"],
      ["Ctrl/⌘ + G", "Group selection"],
      ["Ctrl/⌘ + Shift + G", "Ungroup selection"],
      ["Ctrl/⌘ + Alt + C / V", "Copy / paste style"],
      ["Enter", "Finish a line or path"],
      ["Shift + drag", "Snap line angles or constrain shapes"],
      ["Alt + click", "Remove a selected line bend or select within a group"],
      ["Ctrl/⌘ + A", "Select all"],
      ["Arrows", "Nudge objects 1 px (Shift = 10 px)"],
      ["X", "Swap foreground and background"],
      ["[ / ]", "Brush size down / up"],
    ],
  },
  {
    title: "View and file",
    items: [
      ["Ctrl/⌘ + K", "Command palette"],
      ["Ctrl/⌘ + 0", "Fit page"],
      ["Ctrl/⌘ + 1", "Zoom 100%"],
      ["Ctrl/⌘ + S", "Save project file"],
      ["Ctrl/⌘ + E", "Export"],
      ["+ / -", "Zoom in / out"],
      ["Wheel", "Zoom at cursor (Shift / Alt + wheel pan)"],
      ["Tab on canvas", "Focus mode (hide panels)"],
      ["?", "This shortcut sheet"],
      ["Esc", "Cancel action / deselect"],
    ],
  },
];

export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Shortcuts and quick tips" width="max-w-2xl">
      <div className="mb-4 rounded-xl border border-orange-400/15 bg-orange-400/[0.05] p-3 text-xs leading-relaxed text-white/60">
        All workspaces share one artboard. Paint layers stay under vector objects. Use the workspace tabs to change tools; the document stays the same.
        Everything stays in your browser. Your work autosaves to this browser and comes back on reload.
      </div>
      <div className="grid gap-5 sm:grid-cols-3">
        {SHORTCUT_GROUPS.map((group) => (
          <div key={group.title}>
            <h3 className="mb-2 font-mono text-[10px] uppercase tracking-[.16em] text-orange-300/80">{group.title}</h3>
            <ul className="space-y-1.5">
              {group.items.map(([key, label]) => (
                <li key={key} className="flex items-start justify-between gap-3 text-[11px] leading-snug">
                  <span className="text-white/55">{label}</span>
                  <kbd className="shrink-0 rounded-md border border-white/10 bg-black/40 px-1.5 py-0.5 font-mono text-[9px] text-white/75">{key}</kbd>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Modal>
  );
}

export interface PaletteCommand {
  id: string;
  title: string;
  group: string;
  hint?: string;
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
  commands,
}: {
  open: boolean;
  onClose: () => void;
  commands: PaletteCommand[];
}) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setIndex(0);
    window.setTimeout(() => inputRef.current?.focus(), 30);
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((cmd) => `${cmd.title} ${cmd.group} ${cmd.hint ?? ""}`.toLowerCase().includes(q));
  }, [commands, query]);

  useEffect(() => {
    setIndex(0);
  }, [query]);

  if (!open) return null;
  const run = (cmd: PaletteCommand | undefined) => {
    if (!cmd) return;
    onClose();
    window.setTimeout(() => cmd.run(), 0);
  };

  return (
    <div className="absolute inset-0 z-[85] flex items-start justify-center bg-black/60 p-4 pt-[10vh] backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="ds-pop w-full max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-[#11141b] shadow-2xl">
        <div className="flex items-center gap-3 border-b border-white/[0.07] px-4 py-3">
          <Search className="h-4 w-4 text-white/40" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setIndex((i) => Math.min(filtered.length - 1, i + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setIndex((i) => Math.max(0, i - 1));
              } else if (e.key === "Enter") {
                e.preventDefault();
                run(filtered[index]);
              } else if (e.key === "Escape") {
                e.preventDefault();
                onClose();
              }
            }}
            placeholder="Search commands…"
            className="w-full bg-transparent text-sm text-white outline-none placeholder:text-white/30"
          />
          <kbd className="rounded-md border border-white/10 px-1.5 py-0.5 font-mono text-[9px] text-white/40">Esc</kbd>
        </div>
        <div className="ds-scroll max-h-[52vh] overflow-y-auto p-2">
          {filtered.length === 0 && <p className="px-3 py-8 text-center text-xs text-white/35">No commands match.</p>}
          {filtered.map((cmd, i) => (
            <button
              key={cmd.id}
              type="button"
              onMouseEnter={() => setIndex(i)}
              onClick={() => run(cmd)}
              className={
                "flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition " +
                (i === index ? "bg-orange-400/15 text-white" : "text-white/70 hover:bg-white/5")
              }
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="shrink-0 rounded-md border border-white/10 bg-black/30 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-white/40">{cmd.group}</span>
                <span className="truncate text-xs">{cmd.title}</span>
              </span>
              {cmd.hint && <span className="shrink-0 font-mono text-[10px] text-white/35">{cmd.hint}</span>}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between border-t border-white/[0.07] px-4 py-2 font-mono text-[9px] uppercase tracking-wider text-white/30">
          <span>↑ ↓ navigate · Enter run</span>
          <span className="inline-flex items-center gap-1">
            <Check className="h-3 w-3 text-emerald-400/70" /> {filtered.length} commands
          </span>
        </div>
      </div>
    </div>
  );
}
