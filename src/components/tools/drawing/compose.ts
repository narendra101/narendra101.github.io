import type { Keyframe, MotionState, PhotoAdjust, StudioDoc } from "./types";
import { drawPhotoOverlay, isPhotoDefault, photoFilterString } from "./photo";
import { boundsOf, drawObject } from "./vector";
import { clamp, ctx2d, easeValue, makeCanvas } from "./util";

export interface AnimValues {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
}

const IDENTITY: AnimValues = { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 };

function pick(frame: Keyframe): AnimValues {
  return { x: frame.x, y: frame.y, scale: frame.scale, rotation: frame.rotation, opacity: frame.opacity };
}

export function sampleAnim(motion: MotionState | null | undefined, id: string, time: number): AnimValues {
  if (!motion) return IDENTITY;
  const list = motion.tracks[id];
  if (!list || list.length === 0) return IDENTITY;
  const sorted = [...list].sort((a, b) => a.t - b.t);
  if (time <= sorted[0].t) return pick(sorted[0]);
  if (time >= sorted[sorted.length - 1].t) return pick(sorted[sorted.length - 1]);
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (time >= a.t && time <= b.t) {
      const raw = b.t === a.t ? 0 : (time - a.t) / (b.t - a.t);
      const u = easeValue(raw, motion.ease);
      return {
        x: a.x + (b.x - a.x) * u,
        y: a.y + (b.y - a.y) * u,
        scale: a.scale + (b.scale - a.scale) * u,
        rotation: a.rotation + (b.rotation - a.rotation) * u,
        opacity: a.opacity + (b.opacity - a.opacity) * u,
      };
    }
  }
  return IDENTITY;
}

function applyDocAnim(ctx: CanvasRenderingContext2D, doc: StudioDoc, anim: AnimValues) {
  if (anim.x || anim.y || anim.scale !== 1 || anim.rotation) {
    const cx = doc.width / 2;
    const cy = doc.height / 2;
    ctx.translate(cx + anim.x, cy + anim.y);
    ctx.rotate((anim.rotation * Math.PI) / 180);
    ctx.scale(anim.scale, anim.scale);
    ctx.translate(-cx, -cy);
  }
}

export interface DrawContentOptions {
  photo?: PhotoAdjust | null;
  motion?: MotionState | null;
  time?: number | null;
  showRaster?: boolean;
  showObjects?: boolean;
}

export function drawRasterContent(ctx: CanvasRenderingContext2D, doc: StudioDoc, opts: DrawContentOptions = {}) {
  if (opts.showRaster === false) return;
  const photo = opts.photo && !isPhotoDefault(opts.photo) ? opts.photo : null;
  ctx.save();
  if (photo) ctx.filter = photoFilterString(photo);
  for (const layer of doc.layers) {
    if (!layer.visible) continue;
    const anim = opts.motion && opts.time != null ? sampleAnim(opts.motion, layer.id, opts.time) : null;
    ctx.save();
    if (anim) {
      ctx.globalAlpha = clamp(layer.opacity * anim.opacity, 0, 1);
      applyDocAnim(ctx, doc, anim);
    } else {
      ctx.globalAlpha = clamp(layer.opacity, 0, 1);
    }
    ctx.globalCompositeOperation = layer.blend;
    ctx.drawImage(layer.canvas, 0, 0);
    ctx.restore();
  }
  ctx.restore();
  if (photo) {
    ctx.save();
    drawPhotoOverlay(ctx, doc.width, doc.height, photo);
    ctx.restore();
  }
}

export function drawVectorContent(ctx: CanvasRenderingContext2D, doc: StudioDoc, opts: DrawContentOptions = {}) {
  if (opts.showObjects === false) return;
  for (const obj of doc.objects) {
    if (obj.visible === false) continue;
    const anim = opts.motion && opts.time != null ? sampleAnim(opts.motion, obj.id, opts.time) : null;
    ctx.save();
    if (anim) {
      const b = boundsOf(obj, doc.objects);
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      ctx.globalAlpha = clamp(anim.opacity, 0, 1);
      if (anim.x || anim.y || anim.scale !== 1 || anim.rotation) {
        ctx.translate(cx + anim.x, cy + anim.y);
        ctx.rotate((anim.rotation * Math.PI) / 180);
        ctx.scale(anim.scale, anim.scale);
        ctx.translate(-cx, -cy);
      }
    }
    drawObject(ctx, obj, doc.objects);
    ctx.restore();
  }
}

export interface ComposeOptions {
  scale?: number;
  background?: string;
  includeRaster?: boolean;
  includeObjects?: boolean;
  photo?: PhotoAdjust | null;
  motion?: MotionState | null;
  time?: number | null;
  pixelMode?: boolean;
  frameIndex?: number;
}

export function composeDocument(doc: StudioDoc, options: ComposeOptions = {}): HTMLCanvasElement {
  const scale = clamp(options.scale ?? 1, 0.05, 8);
  const width = Math.max(1, Math.round(doc.width * scale));
  const height = Math.max(1, Math.round(doc.height * scale));
  const canvas = makeCanvas(width, height);
  const ctx = ctx2d(canvas);
  ctx.scale(scale, scale);
  const bg = options.background ?? doc.bg;
  if (bg && bg !== "transparent") {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, doc.width, doc.height);
  }
  if (options.pixelMode) {
    const frame = doc.pixelFrames[options.frameIndex ?? doc.activeFrame] ?? doc.pixelFrames[0];
    if (frame) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(frame, 0, 0, doc.width, doc.height);
    }
  } else {
    drawRasterContent(ctx, doc, {
      photo: options.photo,
      motion: options.motion,
      time: options.time,
      showRaster: options.includeRaster !== false,
    });
    drawVectorContent(ctx, doc, {
      motion: options.motion,
      time: options.time,
      showObjects: options.includeObjects !== false,
    });
  }
  return canvas;
}

export function drawAllTracks(doc: StudioDoc, motion: MotionState): string[] {
  return [...doc.layers.map((l) => l.id), ...doc.objects.map((o) => o.id)];
}

export function drawLabelForTarget(doc: StudioDoc, id: string): string {
  const layer = doc.layers.find((l) => l.id === id);
  if (layer) return layer.name;
  const obj = doc.objects.find((o) => o.id === id);
  if (obj) {
    const label = obj.name || obj.text?.slice(0, 18) || obj.type;
    return `${label}`;
  }
  return id;
}
