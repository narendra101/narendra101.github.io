import { clamp, ctx2d, hexToRgb, makeCanvas, pointInPath } from "./util";

export function floodFill(canvas: HTMLCanvasElement, px: number, py: number, color: string, tolerance: number, clip?: Path2D | null): boolean {
  const w = canvas.width;
  const h = canvas.height;
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  if (ix < 0 || iy < 0 || ix >= w || iy >= h) return false;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  if (clip && !pointInPath(clip, ix + 0.5, iy + 0.5)) return false;
  const image = ctx.getImageData(0, 0, w, h);
  const data = image.data;
  const start = (iy * w + ix) * 4;
  const sr = data[start];
  const sg = data[start + 1];
  const sb = data[start + 2];
  const sa = data[start + 3];
  const { r, g, b } = hexToRgb(color);
  const tol = clamp(tolerance, 0, 100) * 2.55;
  const visited = new Uint8Array(w * h);
  const matches = (x: number, y: number): boolean => {
    const idx = y * w + x;
    if (visited[idx]) return false;
    if (clip && !pointInPath(clip, x + 0.5, y + 0.5)) return false;
    const i = idx * 4;
    const diff = Math.max(Math.abs(data[i] - sr), Math.abs(data[i + 1] - sg), Math.abs(data[i + 2] - sb), Math.abs(data[i + 3] - sa));
    return diff <= tol;
  };
  const stack: number[] = [ix, iy];
  let changed = false;
  while (stack.length > 0) {
    const y = stack.pop() as number;
    let x = stack.pop() as number;
    if (!matches(x, y)) continue;
    while (x > 0 && matches(x - 1, y)) x--;
    let spanUp = false;
    let spanDown = false;
    while (x < w && matches(x, y)) {
      const idx = y * w + x;
      visited[idx] = 1;
      const p = idx * 4;
      data[p] = r;
      data[p + 1] = g;
      data[p + 2] = b;
      data[p + 3] = 255;
      changed = true;
      if (y > 0) {
        const up = matches(x, y - 1);
        if (up && !spanUp) stack.push(x, y - 1);
        spanUp = up;
      }
      if (y < h - 1) {
        const down = matches(x, y + 1);
        if (down && !spanDown) stack.push(x, y + 1);
        spanDown = down;
      }
      x++;
    }
  }
  if (changed) ctx.putImageData(image, 0, 0);
  return changed;
}

export function linePoints(x0: number, y0: number, x1: number, y1: number): [number, number][] {
  const points: [number, number][] = [];
  let x = Math.round(x0);
  let y = Math.round(y0);
  const ex = Math.round(x1);
  const ey = Math.round(y1);
  const dx = Math.abs(ex - x);
  const dy = Math.abs(ey - y);
  const sx = x < ex ? 1 : -1;
  const sy = y < ey ? 1 : -1;
  let err = dx - dy;
  for (let guard = 0; guard < 100000; guard++) {
    points.push([x, y]);
    if (x === ex && y === ey) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
  }
  return points;
}

export function drawPixelBlock(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string, erase: boolean) {
  ctx.globalCompositeOperation = erase ? "destination-out" : "source-over";
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), size, size);
}

export function drawPixelRect(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, filled: boolean, size: number, color: string, erase: boolean) {
  const minX = Math.min(Math.round(x0), Math.round(x1));
  const maxX = Math.max(Math.round(x0), Math.round(x1));
  const minY = Math.min(Math.round(y0), Math.round(y1));
  const maxY = Math.max(Math.round(y0), Math.round(y1));
  if (maxX - minX > 8000 || maxY - minY > 8000) return;
  if (filled) {
    ctx.globalCompositeOperation = erase ? "destination-out" : "source-over";
    ctx.fillStyle = color;
    ctx.fillRect(minX, minY, maxX - minX + size, maxY - minY + size);
    return;
  }
  for (let x = minX; x <= maxX; x++) {
    drawPixelBlock(ctx, x, minY, size, color, erase);
    drawPixelBlock(ctx, x, maxY, size, color, erase);
  }
  for (let y = minY; y <= maxY; y++) {
    drawPixelBlock(ctx, minX, y, size, color, erase);
    drawPixelBlock(ctx, maxX, y, size, color, erase);
  }
}

export function drawPixelEllipse(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, filled: boolean, size: number, color: string, erase: boolean) {
  const minX = Math.min(Math.round(x0), Math.round(x1));
  const maxX = Math.max(Math.round(x0), Math.round(x1));
  const minY = Math.min(Math.round(y0), Math.round(y1));
  const maxY = Math.max(Math.round(y0), Math.round(y1));
  const w = maxX - minX + 1;
  const h = maxY - minY + 1;
  if (w > 4000 || h > 4000) return;
  const rx = w / 2;
  const ry = h / 2;
  const cx = minX + rx;
  const cy = minY + ry;
  const inside = (x: number, y: number) => {
    const nx = (x - cx) / rx;
    const ny = (y - cy) / ry;
    return nx * nx + ny * ny <= 1;
  };
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (!inside(x, y)) continue;
      if (!filled) {
        const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
        if (!edge) continue;
      }
      drawPixelBlock(ctx, x, y, size, color, erase);
    }
  }
}

class ByteWriter {
  private buf = new Uint8Array(65536);
  private len = 0;

  private ensure(extra: number) {
    if (this.len + extra <= this.buf.length) return;
    let size = this.buf.length * 2;
    while (size < this.len + extra) size *= 2;
    const next = new Uint8Array(size);
    next.set(this.buf.subarray(0, this.len));
    this.buf = next;
  }

  u8(v: number) {
    this.ensure(1);
    this.buf[this.len++] = v & 255;
  }

  u16(v: number) {
    this.u8(v & 255);
    this.u8((v >> 8) & 255);
  }

  arr(a: Uint8Array) {
    this.ensure(a.length);
    this.buf.set(a, this.len);
    this.len += a.length;
  }

  ascii(s: string) {
    for (let i = 0; i < s.length; i++) this.u8(s.charCodeAt(i));
  }

  bytes(): Uint8Array {
    return this.buf.slice(0, this.len);
  }
}

function buildPalette(): Uint8Array {
  const palette = new Uint8Array(256 * 3);
  const levels = [0, 51, 102, 153, 204, 255];
  let idx = 0;
  for (const r of levels) {
    for (const g of levels) {
      for (const b of levels) {
        palette[idx * 3] = r;
        palette[idx * 3 + 1] = g;
        palette[idx * 3 + 2] = b;
        idx++;
      }
    }
  }
  for (let i = 0; i < 39; i++) {
    const v = Math.round(((i + 1) * 255) / 40);
    palette[idx * 3] = v;
    palette[idx * 3 + 1] = v;
    palette[idx * 3 + 2] = v;
    idx++;
  }
  return palette;
}

function lzwEncode(indices: Uint8Array, minCodeSize: number): Uint8Array {
  const clearCode = 1 << minCodeSize;
  const endCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let maxCode = (1 << codeSize) - 1;
  let nextCode = endCode + 1;
  let bitBuf = 0;
  let bitCount = 0;
  const raw = new ByteWriter();
  const writeCode = (code: number) => {
    bitBuf |= code << bitCount;
    bitCount += codeSize;
    while (bitCount >= 8) {
      raw.u8(bitBuf & 0xff);
      bitBuf >>>= 8;
      bitCount -= 8;
    }
    if (nextCode > maxCode && codeSize < 12) {
      codeSize++;
      maxCode = (1 << codeSize) - 1;
    }
  };
  let dict = new Map<number, number>();
  writeCode(clearCode);
  if (indices.length > 0) {
    let prefix = indices[0];
    for (let i = 1; i < indices.length; i++) {
      const ch = indices[i];
      const key = (prefix << 8) | ch;
      const found = dict.get(key);
      if (found !== undefined) {
        prefix = found;
        continue;
      }
      writeCode(prefix);
      if (nextCode < 4096) {
        dict.set(key, nextCode);
        nextCode++;
      } else {
        writeCode(clearCode);
        dict = new Map();
        codeSize = minCodeSize + 1;
        maxCode = (1 << codeSize) - 1;
        nextCode = endCode + 1;
      }
      prefix = ch;
    }
    writeCode(prefix);
  }
  writeCode(endCode);
  if (bitCount > 0) raw.u8(bitBuf & 0xff);
  const rawBytes = raw.bytes();
  const blocks = new ByteWriter();
  for (let i = 0; i < rawBytes.length; i += 255) {
    const chunk = rawBytes.subarray(i, Math.min(rawBytes.length, i + 255));
    blocks.u8(chunk.length);
    blocks.arr(chunk);
  }
  blocks.u8(0);
  return blocks.bytes();
}

export interface GifFrame {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export function encodeGif(frames: GifFrame[], delayCs = 10, loop = true): Uint8Array {
  if (frames.length === 0) throw new Error("No frames to encode.");
  const width = frames[0].width;
  const height = frames[0].height;
  const palette = buildPalette();
  const writer = new ByteWriter();
  writer.ascii("GIF89a");
  writer.u16(width);
  writer.u16(height);
  writer.u8(0xf7);
  writer.u8(0);
  writer.u8(0);
  writer.arr(palette);
  if (loop) {
    writer.u8(0x21);
    writer.u8(0xff);
    writer.u8(11);
    writer.ascii("NETSCAPE2.0");
    writer.u8(3);
    writer.u8(1);
    writer.u16(0);
    writer.u8(0);
  }
  const delay = clamp(Math.round(delayCs), 1, 65535);
  const count = width * height;
  for (const frame of frames) {
    const indices = new Uint8Array(count);
    const data = frame.data;
    const limit = Math.min(count, Math.floor(data.length / 4));
    for (let i = 0; i < limit; i++) {
      const p = i * 4;
      if (data[p + 3] < 128) {
        indices[i] = 255;
        continue;
      }
      const r = Math.round(data[p] / 51);
      const g = Math.round(data[p + 1] / 51);
      const b = Math.round(data[p + 2] / 51);
      indices[i] = (r * 6 + g) * 6 + b;
    }
    writer.u8(0x21);
    writer.u8(0xf9);
    writer.u8(4);
    writer.u8(0x09);
    writer.u16(delay);
    writer.u8(255);
    writer.u8(0);
    writer.u8(0x2c);
    writer.u16(0);
    writer.u16(0);
    writer.u16(width);
    writer.u16(height);
    writer.u8(0);
    writer.u8(8);
    writer.arr(lzwEncode(indices, 8));
  }
  writer.u8(0x3b);
  return writer.bytes();
}

export function gifFromCanvases(canvases: HTMLCanvasElement[], delayCs: number, loop = true): Uint8Array {
  const frames: GifFrame[] = canvases.map((canvas) => {
    const ctx = ctx2d(canvas);
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return { data: image.data, width: canvas.width, height: canvas.height };
  });
  return encodeGif(frames, delayCs, loop);
}

export function makeSpriteSheet(frames: HTMLCanvasElement[], scale = 1, columns = 0): HTMLCanvasElement {
  if (frames.length === 0) throw new Error("No frames to export.");
  const cols = columns > 0 ? Math.min(columns, frames.length) : frames.length;
  const rows = Math.ceil(frames.length / cols);
  const fw = Math.max(1, Math.round(frames[0].width * scale));
  const fh = Math.max(1, Math.round(frames[0].height * scale));
  const sheet = makeCanvas(fw * cols, fh * rows);
  const ctx = ctx2d(sheet);
  ctx.imageSmoothingEnabled = false;
  frames.forEach((frame, i) => {
    const x = (i % cols) * fw;
    const y = Math.floor(i / cols) * fh;
    ctx.drawImage(frame, x, y, fw, fh);
  });
  return sheet;
}
