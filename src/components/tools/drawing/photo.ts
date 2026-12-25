import type { PhotoAdjust } from "./types";
import { clamp, ctx2d, makeCanvas } from "./util";

export const FILTER_PRESETS: { id: string; name: string; adjust: Partial<PhotoAdjust> }[] = [
  { id: "bw", name: "Black & White", adjust: { saturation: -100, contrast: 14 } },
  { id: "sepia", name: "Sepia", adjust: { saturation: -35, temperature: 50, brightness: 4, contrast: 6 } },
  { id: "vintage", name: "Vintage", adjust: { saturation: -22, temperature: 28, vignette: 36, grain: 16, contrast: -8, brightness: 5 } },
  { id: "cool", name: "Cool", adjust: { temperature: -42, saturation: 8, contrast: 7 } },
  { id: "warm", name: "Warm", adjust: { temperature: 42, saturation: 10 } },
  { id: "cinema", name: "Cinematic", adjust: { contrast: 24, saturation: -14, temperature: -10, vignette: 32, grain: 10, exposure: -4 } },
  { id: "fade", name: "Fade", adjust: { contrast: -20, brightness: 9, saturation: -18, exposure: 7 } },
  { id: "vivid", name: "Vivid", adjust: { saturation: 38, contrast: 16 } },
  { id: "invert", name: "Invert", adjust: { invert: 100 } },
  { id: "noir", name: "Noir", adjust: { saturation: -100, contrast: 34, vignette: 24, grain: 9 } },
];

export function isPhotoDefault(a: PhotoAdjust): boolean {
  return (
    a.exposure === 0 &&
    a.brightness === 0 &&
    a.contrast === 0 &&
    a.saturation === 0 &&
    a.hue === 0 &&
    a.temperature === 0 &&
    a.tint === 0 &&
    a.vignette === 0 &&
    a.grain === 0 &&
    a.blur === 0 &&
    a.invert === 0
  );
}

export function photoFilterString(a: PhotoAdjust): string {
  const brightness = Math.max(0.05, 1 + a.brightness / 120 + a.exposure / 200);
  const contrast = Math.max(0, 1 + a.contrast / 100);
  const saturate = Math.max(0, 1 + a.saturation / 100);
  const parts = [
    `brightness(${brightness.toFixed(3)})`,
    `contrast(${contrast.toFixed(3)})`,
    `saturate(${saturate.toFixed(3)})`,
  ];
  if (a.hue !== 0) parts.push(`hue-rotate(${a.hue}deg)`);
  if (a.blur > 0) parts.push(`blur(${a.blur}px)`);
  if (a.invert > 0) parts.push(`invert(${(a.invert / 100).toFixed(2)})`);
  return parts.join(" ");
}

let noiseCanvas: HTMLCanvasElement | null = null;

function getNoise(): HTMLCanvasElement {
  if (noiseCanvas) return noiseCanvas;
  const size = 128;
  const canvas = makeCanvas(size, size);
  const ctx = ctx2d(canvas);
  const image = ctx.createImageData(size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    const v = Math.floor(Math.random() * 256);
    image.data[i] = v;
    image.data[i + 1] = v;
    image.data[i + 2] = v;
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  noiseCanvas = canvas;
  return canvas;
}

export function drawPhotoOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, a: PhotoAdjust) {
  ctx.save();
  const temp = clamp(Math.abs(a.temperature) / 100, 0, 1);
  if (temp > 0.001) {
    ctx.globalCompositeOperation = "soft-light";
    ctx.globalAlpha = temp * 0.8;
    ctx.fillStyle = a.temperature > 0 ? "#ff9a3c" : "#3c82ff";
    ctx.fillRect(0, 0, w, h);
  }
  const tint = clamp(Math.abs(a.tint) / 100, 0, 1);
  if (tint > 0.001) {
    ctx.globalCompositeOperation = "soft-light";
    ctx.globalAlpha = tint * 0.6;
    ctx.fillStyle = a.tint > 0 ? "#ff4fd8" : "#3cff9a";
    ctx.fillRect(0, 0, w, h);
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  if (a.vignette > 0) {
    const outer = Math.hypot(w, h) / 2;
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.28, w / 2, h / 2, outer);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, `rgba(0,0,0,${clamp(a.vignette / 100, 0, 1) * 0.85})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  if (a.grain > 0) {
    const pattern = ctx.createPattern(getNoise(), "repeat");
    if (pattern) {
      ctx.globalCompositeOperation = "overlay";
      ctx.globalAlpha = clamp((a.grain / 100) * 0.55, 0, 0.65);
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, w, h);
    }
  }
  ctx.restore();
}

export function bakePhoto(source: HTMLCanvasElement, a: PhotoAdjust): HTMLCanvasElement {
  const out = makeCanvas(source.width, source.height);
  const ctx = ctx2d(out);
  ctx.filter = photoFilterString(a);
  ctx.drawImage(source, 0, 0);
  ctx.filter = "none";
  drawPhotoOverlay(ctx, source.width, source.height, a);
  return out;
}

export function photoSupportsFilter(): boolean {
  if (typeof document === "undefined") return false;
  const ctx = makeCanvas(2, 2).getContext("2d");
  return Boolean(ctx && typeof ctx.filter === "string");
}
