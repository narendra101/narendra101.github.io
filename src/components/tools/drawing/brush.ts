import type { Box } from "./types";
import { clamp, ctx2d, hexToRgb, makeCanvas } from "./util";

export type SymmetryMode = "off" | "x" | "y" | "xy";

export interface BrushPreset {
  id: string;
  name: string;
  hardness: number;
  spacing: number;
  flow: number;
  sizeJitter: number;
  scatter: number;
  texture: "none" | "chalk" | "water";
  pressureSize: boolean;
  pressureFlow: boolean;
  aspect: number;
  angle: number;
}

export const BRUSH_PRESETS: BrushPreset[] = [
  { id: "pen", name: "Pen", hardness: 0.92, spacing: 0.18, flow: 1, sizeJitter: 0, scatter: 0, texture: "none", pressureSize: true, pressureFlow: false, aspect: 1, angle: 0 },
  { id: "pencil", name: "Pencil", hardness: 0.98, spacing: 0.12, flow: 0.82, sizeJitter: 0.14, scatter: 0.14, texture: "chalk", pressureSize: true, pressureFlow: true, aspect: 1, angle: 0 },
  { id: "marker", name: "Marker", hardness: 0.82, spacing: 0.16, flow: 0.55, sizeJitter: 0, scatter: 0, texture: "none", pressureSize: false, pressureFlow: false, aspect: 0.6, angle: -0.65 },
  { id: "ink", name: "Ink", hardness: 0.99, spacing: 0.1, flow: 1, sizeJitter: 0, scatter: 0, texture: "none", pressureSize: true, pressureFlow: false, aspect: 1, angle: 0 },
  { id: "airbrush", name: "Airbrush", hardness: 0.02, spacing: 0.1, flow: 0.055, sizeJitter: 0.05, scatter: 0.08, texture: "none", pressureSize: false, pressureFlow: true, aspect: 1, angle: 0 },
  { id: "water", name: "Watercolor", hardness: 0.12, spacing: 0.14, flow: 0.09, sizeJitter: 0.25, scatter: 0.18, texture: "water", pressureSize: true, pressureFlow: true, aspect: 1, angle: 0 },
  { id: "chalk", name: "Chalk", hardness: 0.65, spacing: 0.22, flow: 0.5, sizeJitter: 0.22, scatter: 0.28, texture: "chalk", pressureSize: true, pressureFlow: true, aspect: 1, angle: 0 },
  { id: "calligraphy", name: "Calligraphy", hardness: 0.95, spacing: 0.12, flow: 0.95, sizeJitter: 0, scatter: 0, texture: "none", pressureSize: true, pressureFlow: false, aspect: 0.34, angle: 0.75 },
];

export const ERASER_PRESET: BrushPreset = {
  id: "eraser",
  name: "Eraser",
  hardness: 0.78,
  spacing: 0.16,
  flow: 1,
  sizeJitter: 0,
  scatter: 0,
  texture: "none",
  pressureSize: true,
  pressureFlow: false,
  aspect: 1,
  angle: 0,
};

function seeded(seed: number): () => number {
  let state = seed % 2147483647;
  if (state <= 0) state += 2147483646;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function rgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

const stampCache = new Map<string, HTMLCanvasElement[]>();
const MAX_STAMP_KEYS = 180;

function buildStamp(brush: BrushPreset, color: string, size: number, variant: number): HTMLCanvasElement {
  const dim = Math.max(8, Math.ceil(size) + 8);
  const canvas = makeCanvas(dim, dim);
  const ctx = ctx2d(canvas);
  const half = dim / 2;
  const radius = Math.max(0.6, size / 2);
  ctx.translate(half, half);
  ctx.rotate(brush.angle);
  ctx.scale(brush.aspect, 1);
  if (brush.hardness >= 0.99) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const inner = radius * clamp(brush.hardness, 0, 0.98);
    const gradient = ctx.createRadialGradient(0, 0, inner, 0, 0, radius);
    gradient.addColorStop(0, rgba(color, 1));
    gradient.addColorStop(clamp(0.35 + brush.hardness * 0.5, 0, 0.98), rgba(color, 0.96));
    gradient.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  if (brush.texture !== "none") {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "destination-out";
    const rnd = seeded(hashString(`${brush.id}|${variant}|${Math.round(size)}`));
    if (brush.texture === "chalk") {
      const count = Math.round(clamp(size * 1.6, 8, 130));
      for (let i = 0; i < count; i++) {
        const a = rnd() * Math.PI * 2;
        const d = Math.sqrt(rnd()) * radius;
        const r = Math.max(0.5, rnd() * size * 0.055);
        ctx.fillStyle = `rgba(0,0,0,${0.25 + rnd() * 0.55})`;
        ctx.beginPath();
        ctx.arc(half + Math.cos(a) * d, half + Math.sin(a) * d, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const blobs = 7;
      for (let i = 0; i < blobs; i++) {
        const a = rnd() * Math.PI * 2;
        const d = radius * (0.35 + rnd() * 0.6);
        const r = Math.max(1, radius * (0.14 + rnd() * 0.2));
        const g = ctx.createRadialGradient(half + Math.cos(a) * d, half + Math.sin(a) * d, 0, half + Math.cos(a) * d, half + Math.sin(a) * d, r);
        g.addColorStop(0, "rgba(0,0,0,0.55)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, dim, dim);
      }
    }
  }
  return canvas;
}

export function getStamps(brush: BrushPreset, color: string, size: number): HTMLCanvasElement[] {
  const rounded = Math.max(1, Math.round(size));
  const key = `${brush.id}|${color}|${rounded}`;
  let stamps = stampCache.get(key);
  if (!stamps) {
    if (stampCache.size >= MAX_STAMP_KEYS) {
      const first = stampCache.keys().next().value;
      if (first !== undefined) stampCache.delete(first);
    }
    stamps = [0, 1, 2].map((variant) => buildStamp(brush, color, size, variant));
    stampCache.set(key, stamps);
  }
  return stamps;
}

export function clearStampCache() {
  stampCache.clear();
}

export function symmetryPoints(x: number, y: number, mode: SymmetryMode, docW: number, docH: number): { x: number; y: number }[] {
  const points = [{ x, y }];
  if (mode === "x" || mode === "xy") points.push({ x: docW - x, y });
  if (mode === "y" || mode === "xy") points.push({ x, y: docH - y });
  if (mode === "xy") points.push({ x: docW - x, y: docH - y });
  return points;
}

export interface StrokeOptions {
  layer: HTMLCanvasElement;
  brush: BrushPreset;
  color: string;
  size: number;
  opacity: number;
  symmetry: SymmetryMode;
  docW: number;
  docH: number;
  selection?: Path2D | null;
  erase?: boolean;
  pressureEnabled?: boolean;
}

export class StrokeEngine {
  private opts: StrokeOptions;
  private ctx: CanvasRenderingContext2D;
  private last: { x: number; y: number; pressure: number } | null = null;
  private nextDist = 0;
  private spacing: number;
  bbox: Box | null = null;

  constructor(opts: StrokeOptions) {
    this.opts = opts;
    this.ctx = ctx2d(opts.layer);
    this.spacing = Math.max(0.8, opts.size * Math.max(0.04, opts.brush.spacing));
    this.nextDist = this.spacing;
    this.ctx.save();
    if (opts.selection) this.ctx.clip(opts.selection);
  }

  begin(x: number, y: number, pressure: number) {
    this.stamp(x, y, pressure);
    this.last = { x, y, pressure };
    this.nextDist = this.spacing;
  }

  move(x: number, y: number, pressure: number) {
    const last = this.last;
    if (!last) {
      this.begin(x, y, pressure);
      return;
    }
    const dx = x - last.x;
    const dy = y - last.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.001) return;
    let d = this.nextDist;
    while (d <= dist) {
      const t = d / dist;
      this.stamp(last.x + dx * t, last.y + dy * t, last.pressure + (pressure - last.pressure) * t);
      d += this.spacing;
    }
    this.nextDist = d - dist;
    this.last = { x, y, pressure };
  }

  end() {
    this.ctx.restore();
  }

  private stamp(x: number, y: number, rawPressure: number) {
    const { brush, color, size, opacity, symmetry, docW, docH, erase, pressureEnabled } = this.opts;
    const pressure = pressureEnabled ? clamp(rawPressure, 0.02, 1) : 1;
    let scale = brush.pressureSize ? 0.18 + 0.82 * pressure : 1;
    scale *= 1 - brush.sizeJitter * Math.random();
    const drawSize = Math.max(1, size * scale);
    const alpha = clamp(brush.flow * opacity * (brush.pressureFlow ? 0.12 + 0.88 * pressure : 1), 0, 1);
    const sx = x + (brush.scatter ? (Math.random() - 0.5) * 2 * brush.scatter * size : 0);
    const sy = y + (brush.scatter ? (Math.random() - 0.5) * 2 * brush.scatter * size : 0);
    const stamps = getStamps(brush, erase ? "#000000" : color, size);
    const positions = symmetryPoints(sx, sy, symmetry, docW, docH);
    this.ctx.globalCompositeOperation = erase ? "destination-out" : "source-over";
    for (const pos of positions) {
      const sprite = stamps[Math.floor(Math.random() * stamps.length)];
      const target = sprite.width * (drawSize / Math.max(1, Math.round(size)));
      this.ctx.globalAlpha = alpha;
      this.ctx.drawImage(sprite, pos.x - target / 2, pos.y - target / 2, target, target);
      const pad = drawSize / 2 + 2;
      const box = this.bbox;
      if (!box) this.bbox = { x: pos.x - pad, y: pos.y - pad, w: pad * 2, h: pad * 2 };
      else {
        const x2 = Math.max(box.x + box.w, pos.x + pad);
        const y2 = Math.max(box.y + box.h, pos.y + pad);
        box.x = Math.min(box.x, pos.x - pad);
        box.y = Math.min(box.y, pos.y - pad);
        box.w = x2 - box.x;
        box.h = y2 - box.y;
      }
    }
  }
}

let blurScratch: HTMLCanvasElement | null = null;

export function blurAt(layer: HTMLCanvasElement, cx: number, cy: number, radius: number, strength: number) {
  const r = Math.max(2, radius);
  const size = Math.ceil(r * 2);
  if (!blurScratch) blurScratch = makeCanvas(size, size);
  if (blurScratch.width !== size || blurScratch.height !== size) {
    blurScratch.width = size;
    blurScratch.height = size;
  }
  const sx = Math.round(cx - r);
  const sy = Math.round(cy - r);
  const tmp = ctx2d(blurScratch);
  tmp.clearRect(0, 0, size, size);
  tmp.filter = `blur(${Math.max(1, Math.round(r * 0.2))}px)`;
  tmp.drawImage(layer, sx, sy, size, size, 0, 0, size, size);
  tmp.filter = "none";
  tmp.globalCompositeOperation = "destination-in";
  const g = tmp.createRadialGradient(size / 2, size / 2, r * 0.3, size / 2, size / 2, r);
  g.addColorStop(0, "rgba(0,0,0,1)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  tmp.fillStyle = g;
  tmp.fillRect(0, 0, size, size);
  tmp.globalCompositeOperation = "source-over";
  const lctx = ctx2d(layer);
  lctx.save();
  lctx.globalAlpha = clamp(strength, 0, 1);
  lctx.drawImage(blurScratch, sx, sy);
  lctx.restore();
}
