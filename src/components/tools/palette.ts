export interface Swatch {
  hex: string;
  r: number;
  g: number;
  b: number;
  share: number;
}

function toHex(r: number, g: number, b: number): string {
  const part = (value: number) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}`;
}

export function extractPalette(pixels: Uint8ClampedArray, maxColors = 6): Swatch[] {
  const points: number[][] = [];
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue;
    points.push([pixels[i], pixels[i + 1], pixels[i + 2]]);
  }
  if (points.length === 0 || maxColors < 1) return [];

  const boxes: number[][][] = [points];
  while (boxes.length < maxColors) {
    let bestIndex = -1;
    let bestScore = -1;
    let bestChannel = 0;
    for (let i = 0; i < boxes.length; i++) {
      const box = boxes[i];
      if (box.length < 2) continue;
      const min = [255, 255, 255];
      const max = [0, 0, 0];
      for (const p of box) {
        for (let c = 0; c < 3; c++) {
          if (p[c] < min[c]) min[c] = p[c];
          if (p[c] > max[c]) max[c] = p[c];
        }
      }
      let channel = 0;
      let range = max[0] - min[0];
      for (let c = 1; c < 3; c++) {
        if (max[c] - min[c] > range) {
          range = max[c] - min[c];
          channel = c;
        }
      }
      if (range === 0) continue;
      const score = range * Math.sqrt(box.length);
      if (score > bestScore) {
        bestScore = score;
        bestIndex = i;
        bestChannel = channel;
      }
    }
    if (bestIndex < 0) break;
    const box = boxes[bestIndex];
    box.sort((a, b) => a[bestChannel] - b[bestChannel]);
    const mid = Math.floor(box.length / 2);
    boxes.splice(bestIndex, 1, box.slice(0, mid), box.slice(mid));
  }

  const total = points.length;
  const swatches: Swatch[] = [];
  for (const box of boxes) {
    if (box.length === 0) continue;
    let r = 0;
    let g = 0;
    let b = 0;
    for (const p of box) {
      r += p[0];
      g += p[1];
      b += p[2];
    }
    const rAvg = Math.round(r / box.length);
    const gAvg = Math.round(g / box.length);
    const bAvg = Math.round(b / box.length);
    swatches.push({ hex: toHex(rAvg, gAvg, bAvg), r: rAvg, g: gAvg, b: bAvg, share: box.length / total });
  }
  swatches.sort((a, b) => b.share - a.share);
  return swatches;
}

export function paletteCss(swatches: Swatch[]): string {
  if (swatches.length === 0) return "";
  const lines = swatches.map((swatch, index) => `  --color-${index + 1}: ${swatch.hex};`);
  return `:root {\n${lines.join("\n")}\n}`;
}
