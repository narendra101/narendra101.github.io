import type { BezierNode, Box, VecObject } from "./types";
import { clamp } from "./util";

export function centerOf(obj: { x: number; y: number; w: number; h: number }): { x: number; y: number } {
  return { x: obj.x + obj.w / 2, y: obj.y + obj.h / 2 };
}

export function resolveEndpoints(obj: VecObject, all: VecObject[]): { x1: number; y1: number; x2: number; y2: number } {
  if (obj.type === "line" || obj.type === "arrow") {
    if (obj.startId || obj.endId) {
      const startObj = obj.startId ? all.find((o) => o.id === obj.startId && o !== obj) : undefined;
      const endObj = obj.endId ? all.find((o) => o.id === obj.endId && o !== obj) : undefined;
      const freeStart = { x: obj.x, y: obj.y };
      const freeEnd = { x: obj.x + obj.w, y: obj.y + obj.h };
      const startCenter = startObj ? centerOf(startObj) : freeStart;
      const endCenter = endObj ? centerOf(endObj) : freeEnd;
      const p1 = startObj
        ? obj.startNorm
          ? { x: startObj.x + obj.startNorm.x * startObj.w, y: startObj.y + obj.startNorm.y * startObj.h }
          : edgePoint(startObj, endCenter)
        : startCenter;
      const p2 = endObj
        ? obj.endNorm
          ? { x: endObj.x + obj.endNorm.x * endObj.w, y: endObj.y + obj.endNorm.y * endObj.h }
          : edgePoint(endObj, startCenter)
        : endCenter;
      return { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y };
    }
    return { x1: obj.x, y1: obj.y, x2: obj.x + obj.w, y2: obj.y + obj.h };
  }
  return { x1: obj.x, y1: obj.y, x2: obj.x + obj.w, y2: obj.y + obj.h };
}

export function edgePoint(obj: VecObject, toward: { x: number; y: number }): { x: number; y: number } {
  const c = centerOf(obj);
  const dx = toward.x - c.x;
  const dy = toward.y - c.y;
  if (Math.abs(dx) < 0.0001 && Math.abs(dy) < 0.0001) return c;
  const hw = Math.max(1, obj.w / 2);
  const hh = Math.max(1, obj.h / 2);
  const tx = Math.abs(dx) > 0.0001 ? hw / Math.abs(dx) : Number.POSITIVE_INFINITY;
  const ty = Math.abs(dy) > 0.0001 ? hh / Math.abs(dy) : Number.POSITIVE_INFINITY;
  const t = Math.min(tx, ty);
  return { x: c.x + dx * t, y: c.y + dy * t };
}

export function boundsOf(obj: VecObject, all: VecObject[]): Box {
  if (obj.type === "line" || obj.type === "arrow") {
    const e = resolveEndpoints(obj, all);
    return { x: Math.min(e.x1, e.x2), y: Math.min(e.y1, e.y2), w: Math.abs(e.x2 - e.x1), h: Math.abs(e.y2 - e.y1) };
  }
  return { x: obj.x, y: obj.y, w: obj.w, h: obj.h };
}

export function selectionBounds(objs: VecObject[], all: VecObject[]): Box | null {
  if (objs.length === 0) return null;
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const obj of objs) {
    const b = boundsOf(obj, all);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.w);
    maxY = Math.max(maxY, b.y + b.h);
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

function rotatePoint(pt: { x: number; y: number }, center: { x: number; y: number }, angle: number): { x: number; y: number } {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const dx = pt.x - center.x;
  const dy = pt.y - center.y;
  return { x: center.x + dx * c - dy * s, y: center.y + dx * s + dy * c };
}

function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 < 0.0001) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / len2;
  t = clamp(t, 0, 1);
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}

export function hitObject(obj: VecObject, all: VecObject[], pt: { x: number; y: number }, tolerance = 4): boolean {
  if (obj.visible === false) return false;
  if (obj.type === "line" || obj.type === "arrow") {
    const e = resolveEndpoints(obj, all);
    return distToSegment(pt.x, pt.y, e.x1, e.y1, e.x2, e.y2) <= Math.max(8, obj.strokeWidth + tolerance);
  }
  const b = boundsOf(obj, all);
  if (obj.type === "ellipse" || obj.type === "bubble" || obj.type === "thought") {
    const c = centerOf(b);
    const local = obj.rotation ? rotatePoint(pt, c, (-obj.rotation * Math.PI) / 180) : pt;
    const rx = Math.max(1, b.w / 2 + tolerance);
    const ry = Math.max(1, b.h / 2 + tolerance);
    const nx = (local.x - c.x) / rx;
    const ny = (local.y - c.y) / ry;
    if (nx * nx + ny * ny <= 1) return true;
  }
  const c = centerOf(b);
  const local = obj.rotation ? rotatePoint(pt, c, (-obj.rotation * Math.PI) / 180) : pt;
  const tol = Math.max(tolerance, obj.strokeWidth / 2 + 2);
  return local.x >= b.x - tol && local.x <= b.x + b.w + tol && local.y >= b.y - tol && local.y <= b.y + b.h + tol;
}

export function hitTopObject(objects: VecObject[], pt: { x: number; y: number }, tolerance = 4): VecObject | null {
  for (let i = objects.length - 1; i >= 0; i--) {
    const obj = objects[i];
    if (obj.locked) continue;
    if (hitObject(obj, objects, pt, tolerance)) return obj;
  }
  return null;
}

export function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, Math.min(Math.abs(w), Math.abs(h)) / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

export function fontString(o: { fontSize?: number; fontFamily?: string; bold?: boolean; italic?: boolean }): string {
  const weight = o.bold ? "700" : "500";
  const style = o.italic ? "italic " : "";
  const family = o.fontFamily || "Manrope";
  return `${style}${weight} ${o.fontSize ?? 18}px "${family}", sans-serif`;
}

export function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  const paragraphs = text.split("\n");
  for (const paragraph of paragraphs) {
    if (paragraph === "") {
      lines.push("");
      continue;
    }
    const words = paragraph.split(/\s+/);
    let current = "";
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width <= maxWidth || current === "") {
        if (current === "" && ctx.measureText(word).width > maxWidth) {
          let chunk = "";
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width > maxWidth && chunk !== "") {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        } else {
          current = test;
        }
      } else {
        lines.push(current);
        current = word;
      }
    }
    lines.push(current);
  }
  return lines;
}

export interface TextBlockStyle {
  color: string;
  fontSize: number;
  fontFamily?: string;
  bold?: boolean;
  italic?: boolean;
  align?: "left" | "center" | "right";
  vertical?: "top" | "center";
  padding?: number;
}

export function drawTextBlock(ctx: CanvasRenderingContext2D, text: string, box: Box, style: TextBlockStyle) {
  if (!text) return;
  const pad = style.padding ?? 10;
  const align = style.align ?? "left";
  ctx.save();
  ctx.font = fontString({ fontSize: style.fontSize, fontFamily: style.fontFamily, bold: style.bold, italic: style.italic });
  ctx.fillStyle = style.color;
  ctx.textBaseline = "middle";
  ctx.textAlign = align;
  const maxWidth = Math.max(8, box.w - pad * 2);
  const lines = wrapText(ctx, text, maxWidth);
  const lineHeight = style.fontSize * 1.28;
  const total = lines.length * lineHeight;
  let y: number;
  if (style.vertical === "center") {
    y = box.y + box.h / 2 - total / 2 + lineHeight / 2;
  } else {
    y = box.y + pad + lineHeight / 2;
  }
  const x = align === "left" ? box.x + pad : align === "center" ? box.x + box.w / 2 : box.x + box.w - pad;
  for (const line of lines) {
    ctx.fillText(line, x, y);
    y += lineHeight;
  }
  ctx.restore();
}

function tracePath(ctx: CanvasRenderingContext2D, obj: VecObject) {
  const nodes = obj.nodes;
  if (!nodes || nodes.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(obj.x + nodes[0].x * obj.w, obj.y + nodes[0].y * obj.h);
  const count = obj.closed ? nodes.length : nodes.length - 1;
  for (let i = 0; i < count; i++) {
    const a = nodes[i];
    const b = nodes[(i + 1) % nodes.length];
    const p3x = obj.x + b.x * obj.w;
    const p3y = obj.y + b.y * obj.h;
    if (a.outX || a.outY || b.inX || b.inY) {
      ctx.bezierCurveTo(
        obj.x + (a.x + a.outX) * obj.w,
        obj.y + (a.y + a.outY) * obj.h,
        obj.x + (b.x + b.inX) * obj.w,
        obj.y + (b.y + b.inY) * obj.h,
        p3x,
        p3y,
      );
    } else {
      ctx.lineTo(p3x, p3y);
    }
  }
  if (obj.closed) ctx.closePath();
}

function polyPath(ctx: CanvasRenderingContext2D, points: { x: number; y: number }[]) {
  ctx.beginPath();
  points.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
}

function starPoints(obj: VecObject): { x: number; y: number }[] {
  const points = Math.max(3, Math.round(obj.points ?? 5));
  const inner = clamp(obj.innerRatio ?? 0.45, 0.1, 0.95);
  const cx = obj.x + obj.w / 2;
  const cy = obj.y + obj.h / 2;
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < points * 2; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / points;
    const ratio = i % 2 === 0 ? 1 : inner;
    pts.push({ x: cx + Math.cos(angle) * (obj.w / 2) * ratio, y: cy + Math.sin(angle) * (obj.h / 2) * ratio });
  }
  return pts;
}

function arrowHead(ctx: CanvasRenderingContext2D, tipX: number, tipY: number, fromX: number, fromY: number, size: number) {
  const angle = Math.atan2(tipY - fromY, tipX - fromX);
  const spread = 0.42;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(tipX - Math.cos(angle - spread) * size, tipY - Math.sin(angle - spread) * size);
  ctx.lineTo(tipX - Math.cos(angle + spread) * size, tipY - Math.sin(angle + spread) * size);
  ctx.closePath();
  ctx.fill();
}

export function drawObject(ctx: CanvasRenderingContext2D, obj: VecObject, all: VecObject[]) {
  if (obj.visible === false) return;
  const fillable = Boolean(obj.fill) && obj.fill !== "none" && obj.fill !== "transparent";
  const strokable = Boolean(obj.stroke) && obj.stroke !== "none" && obj.strokeWidth > 0;
  ctx.save();
  ctx.globalAlpha *= clamp(obj.opacity, 0, 1);
  if (obj.rotation) {
    const cx = obj.x + obj.w / 2;
    const cy = obj.y + obj.h / 2;
    ctx.translate(cx, cy);
    ctx.rotate((obj.rotation * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const setStroke = () => {
    ctx.strokeStyle = obj.stroke;
    ctx.lineWidth = obj.strokeWidth;
    if (obj.dashed) ctx.setLineDash([Math.max(4, obj.strokeWidth * 3), Math.max(3, obj.strokeWidth * 2)]);
  };
  const paintShape = () => {
    if (fillable) {
      ctx.fillStyle = obj.fill;
      ctx.fill();
    }
    if (strokable) {
      setStroke();
      ctx.stroke();
    }
  };

  const shapeText = () => {
    if (!obj.text) return;
    drawTextBlock(ctx, obj.text, { x: obj.x, y: obj.y, w: obj.w, h: obj.h }, {
      color: obj.textColor || "#111827",
      fontSize: obj.fontSize ?? 16,
      fontFamily: obj.fontFamily,
      bold: obj.bold,
      italic: obj.italic,
      align: obj.align || "center",
      vertical: "center",
      padding: 10,
    });
  };

  switch (obj.type) {
    case "rect":
    case "roundRect": {
      roundRectPath(ctx, obj.x, obj.y, obj.w, obj.h, obj.radius || (obj.type === "roundRect" ? 10 : 0));
      paintShape();
      shapeText();
      break;
    }
    case "ellipse": {
      ctx.beginPath();
      ctx.ellipse(obj.x + obj.w / 2, obj.y + obj.h / 2, Math.max(0.5, obj.w / 2), Math.max(0.5, obj.h / 2), 0, 0, Math.PI * 2);
      paintShape();
      shapeText();
      break;
    }
    case "diamond": {
      const cx = obj.x + obj.w / 2;
      const cy = obj.y + obj.h / 2;
      polyPath(ctx, [
        { x: cx, y: obj.y },
        { x: obj.x + obj.w, y: cy },
        { x: cx, y: obj.y + obj.h },
        { x: obj.x, y: cy },
      ]);
      paintShape();
      shapeText();
      break;
    }
    case "triangle": {
      polyPath(ctx, [
        { x: obj.x + obj.w / 2, y: obj.y },
        { x: obj.x + obj.w, y: obj.y + obj.h },
        { x: obj.x, y: obj.y + obj.h },
      ]);
      paintShape();
      shapeText();
      break;
    }
    case "star": {
      polyPath(ctx, starPoints(obj));
      paintShape();
      shapeText();
      break;
    }
    case "sticky": {
      ctx.save();
      ctx.shadowColor = "rgba(15,23,42,0.25)";
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 5;
      roundRectPath(ctx, obj.x, obj.y, obj.w, obj.h, obj.radius || 10);
      if (fillable) {
        ctx.fillStyle = obj.fill;
        ctx.fill();
      }
      ctx.restore();
      if (strokable) {
        roundRectPath(ctx, obj.x, obj.y, obj.w, obj.h, obj.radius || 10);
        setStroke();
        ctx.stroke();
      }
      drawTextBlock(ctx, obj.text ?? "", { x: obj.x, y: obj.y, w: obj.w, h: obj.h }, {
        color: obj.textColor || "#1f2937",
        fontSize: obj.fontSize ?? 18,
        fontFamily: obj.fontFamily,
        bold: obj.bold,
        italic: obj.italic,
        align: "center",
        vertical: "center",
        padding: 14,
      });
      break;
    }
    case "frame": {
      roundRectPath(ctx, obj.x, obj.y, obj.w, obj.h, obj.radius || 0);
      if (fillable) {
        ctx.fillStyle = obj.fill;
        ctx.fill();
      }
      if (strokable) {
        setStroke();
        ctx.stroke();
      }
      if (obj.text) {
        drawTextBlock(ctx, obj.text, { x: obj.x, y: obj.y + 4, w: obj.w, h: obj.h }, {
          color: obj.textColor || "#64748b",
          fontSize: obj.fontSize ?? 15,
          fontFamily: obj.fontFamily,
          bold: obj.bold,
          italic: obj.italic,
          align: obj.align || "left",
          vertical: "top",
          padding: 10,
        });
      }
      break;
    }
    case "caption": {
      roundRectPath(ctx, obj.x, obj.y, obj.w, obj.h, obj.radius || 2);
      paintShape();
      drawTextBlock(ctx, obj.text ?? "", { x: obj.x, y: obj.y, w: obj.w, h: obj.h }, {
        color: obj.textColor || "#111827",
        fontSize: obj.fontSize ?? 16,
        fontFamily: obj.fontFamily,
        bold: obj.bold,
        italic: obj.italic,
        align: obj.align || "left",
        vertical: "top",
        padding: 10,
      });
      break;
    }
    case "bubble":
    case "thought": {
      const ex = obj.x + obj.w * 0.04;
      const ey = obj.y + obj.h * 0.02;
      const ew = obj.w * 0.92;
      const eh = obj.h * 0.8;
      const cx = ex + ew / 2;
      const cy = ey + eh / 2;
      const tipX = obj.x + (obj.tailX ?? 0.7) * obj.w;
      const tipY = obj.y + (obj.tailY ?? 0.98) * obj.h;
      if (obj.type === "bubble") {
        const baseY = ey + eh * 0.88;
        const base1 = { x: cx - ew * 0.14, y: baseY };
        const base2 = { x: cx + ew * 0.05, y: baseY };
        if (fillable) {
          ctx.fillStyle = obj.fill;
          ctx.beginPath();
          ctx.ellipse(cx, cy, ew / 2, eh / 2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(base1.x, base1.y);
          ctx.lineTo(tipX, tipY);
          ctx.lineTo(base2.x, base2.y);
          ctx.closePath();
          ctx.fill();
        }
        if (strokable) {
          setStroke();
          ctx.beginPath();
          ctx.ellipse(cx, cy, ew / 2, eh / 2, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(base1.x, base1.y);
          ctx.lineTo(tipX, tipY);
          ctx.lineTo(base2.x, base2.y);
          ctx.stroke();
        }
      } else {
        if (fillable) ctx.fillStyle = obj.fill;
        if (strokable) setStroke();
        ctx.beginPath();
        ctx.ellipse(cx, cy, ew / 2, eh / 2, 0, 0, Math.PI * 2);
        paintShape();
        for (let i = 0; i < 3; i++) {
          const t = (i + 1) / 4;
          const bx = cx + (tipX - cx) * t;
          const by = ey + eh * 0.9 + (tipY - (ey + eh * 0.9)) * t;
          const r = Math.max(3, obj.w * (0.055 - i * 0.012));
          ctx.beginPath();
          ctx.arc(bx, by, r, 0, Math.PI * 2);
          paintShape();
        }
      }
      drawTextBlock(ctx, obj.text ?? "", { x: ex, y: ey, w: ew, h: eh }, {
        color: obj.textColor || "#111827",
        fontSize: obj.fontSize ?? 18,
        fontFamily: obj.fontFamily,
        bold: obj.bold,
        italic: obj.italic,
        align: "center",
        vertical: "center",
        padding: 16,
      });
      break;
    }
    case "line":
    case "arrow": {
      const e = resolveEndpoints(obj, all);
      if (strokable) {
        setStroke();
        ctx.beginPath();
        ctx.moveTo(e.x1, e.y1);
        ctx.lineTo(e.x2, e.y2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = obj.stroke;
        const head = Math.max(9, obj.strokeWidth * 3.4);
        if (obj.type === "arrow" && obj.arrowStart) arrowHead(ctx, e.x1, e.y1, e.x2, e.y2, head);
        if (obj.type === "arrow" && obj.arrowEnd !== false) {
          arrowHead(ctx, e.x2, e.y2, e.x1, e.y1, head);
        }
      }
      break;
    }
    case "path": {
      tracePath(ctx, obj);
      paintShape();
      break;
    }
    case "text": {
      drawTextBlock(ctx, obj.text ?? "", { x: obj.x, y: obj.y, w: obj.w, h: obj.h }, {
        color: obj.textColor || "#111827",
        fontSize: obj.fontSize ?? 36,
        fontFamily: obj.fontFamily,
        bold: obj.bold,
        italic: obj.italic,
        align: obj.align || "left",
        vertical: "top",
        padding: 2,
      });
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

/** Convert a freehand or click path from absolute points into an object path. */
export function nodesFromPoints(points: { x: number; y: number }[], smooth = false): { x: number; y: number; w: number; h: number; nodes: BezierNode[] } {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  const w = Math.max(1, maxX - minX);
  const h = Math.max(1, maxY - minY);
  const nodes: BezierNode[] = points.map((p) => {
    const nx = (p.x - minX) / w;
    const ny = (p.y - minY) / h;
    return { x: nx, y: ny, inX: 0, inY: 0, outX: 0, outY: 0 };
  });
  if (smooth && nodes.length > 2) {
    for (let i = 0; i < nodes.length; i++) {
      const prev = nodes[Math.max(0, i - 1)];
      const next = nodes[Math.min(nodes.length - 1, i + 1)];
      const tx = (next.x - prev.x) / 6;
      const ty = (next.y - prev.y) / 6;
      nodes[i].inX = -tx;
      nodes[i].inY = -ty;
      nodes[i].outX = tx;
      nodes[i].outY = ty;
    }
  }
  return { x: minX, y: minY, w, h, nodes };
}

export function simplifyPoints(points: { x: number; y: number }[], tolerance = 1.6): { x: number; y: number }[] {
  if (points.length <= 2) return points;
  const out: { x: number; y: number }[] = [points[0]];
  let last = points[0];
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    if (Math.hypot(p.x - last.x, p.y - last.y) >= tolerance) {
      out.push(p);
      last = p;
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

function escapeXml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function ptsStr(points: { x: number; y: number }[]): string {
  return points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
}

function strokeAttrs(obj: VecObject): string {
  const dash = obj.dashed ? ` stroke-dasharray="${Math.max(4, obj.strokeWidth * 3)} ${Math.max(3, obj.strokeWidth * 2)}"` : "";
  return `stroke="${escapeXml(obj.stroke)}" stroke-width="${obj.strokeWidth}" stroke-linejoin="round" stroke-linecap="round"${dash}`;
}

export function objectsToSvg(objects: VecObject[], width: number, height: number, bg: string, rasterPng?: string): string {
  const parts: string[] = [];
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`);
  if (bg && bg !== "transparent") parts.push(`<rect width="${width}" height="${height}" fill="${escapeXml(bg)}"/>`);
  if (rasterPng) parts.push(`<image href="${rasterPng}" x="0" y="0" width="${width}" height="${height}" preserveAspectRatio="none"/>`);
  const measure = typeof document !== "undefined" ? document.createElement("canvas").getContext("2d") : null;

  const textSvg = (text: string, box: Box, style: TextBlockStyle): string => {
    if (!text) return "";
    const pad = style.padding ?? 10;
    const size = style.fontSize;
    const family = style.fontFamily || "Manrope";
    let lines: string[];
    if (measure) {
      measure.font = fontString({ fontSize: size, fontFamily: family, bold: style.bold, italic: style.italic });
      lines = wrapText(measure, text, Math.max(8, box.w - pad * 2));
    } else {
      lines = text.split("\n");
    }
    const lineHeight = size * 1.28;
    const total = lines.length * lineHeight;
    let y = style.vertical === "center" ? box.y + box.h / 2 - total / 2 + lineHeight / 2 : box.y + pad + lineHeight / 2;
    const align = style.align ?? "left";
    const x = align === "left" ? box.x + pad : align === "center" ? box.x + box.w / 2 : box.x + box.w - pad;
    const anchor = align === "left" ? "start" : align === "center" ? "middle" : "end";
    const weight = style.bold ? "700" : "500";
    const styleAttr = style.italic ? "italic" : "normal";
    const rows = lines
      .map((line) => `<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" text-anchor="${anchor}" dominant-baseline="middle" font-family="${escapeXml(family)}" font-size="${size}" font-weight="${weight}" font-style="${styleAttr}" fill="${escapeXml(style.color)}">${escapeXml(line)}</text>`)
      .join("");
    return rows;
  };

  for (const obj of objects) {
    if (obj.visible === false) continue;
    const fillable = Boolean(obj.fill) && obj.fill !== "none" && obj.fill !== "transparent";
    const strokable = Boolean(obj.stroke) && obj.stroke !== "none" && obj.strokeWidth > 0;
    const fillAttr = fillable ? ` fill="${escapeXml(obj.fill)}"` : ` fill="none"`;
    const strokeAttr = strokable ? " " + strokeAttrs(obj) : "";
    const cx = obj.x + obj.w / 2;
    const cy = obj.y + obj.h / 2;
    const transform = obj.rotation ? ` transform="rotate(${obj.rotation} ${cx} ${cy})"` : "";
    const shapeTextSvg = () =>
      textSvg(obj.text ?? "", { x: obj.x, y: obj.y, w: obj.w, h: obj.h }, {
        color: obj.textColor || "#111827",
        fontSize: obj.fontSize ?? 16,
        fontFamily: obj.fontFamily,
        bold: obj.bold,
        italic: obj.italic,
        align: obj.align || "center",
        vertical: "center",
        padding: 10,
      });
    let body = "";
    switch (obj.type) {
      case "rect":
      case "roundRect": {
        const rx = obj.radius ?? (obj.type === "roundRect" ? 10 : 0);
        body = `<rect x="${obj.x}" y="${obj.y}" width="${obj.w}" height="${obj.h}" rx="${rx}"${fillAttr}${strokeAttr}/>`;
        body += shapeTextSvg();
        break;
      }
      case "ellipse":
        body = `<ellipse cx="${cx}" cy="${cy}" rx="${obj.w / 2}" ry="${obj.h / 2}"${fillAttr}${strokeAttr}/>`;
        body += shapeTextSvg();
        break;
      case "diamond":
        body = `<polygon points="${ptsStr([{ x: cx, y: obj.y }, { x: obj.x + obj.w, y: cy }, { x: cx, y: obj.y + obj.h }, { x: obj.x, y: cy }])}"${fillAttr}${strokeAttr}/>`;
        body += shapeTextSvg();
        break;
      case "triangle":
        body = `<polygon points="${ptsStr([{ x: cx, y: obj.y }, { x: obj.x + obj.w, y: obj.y + obj.h }, { x: obj.x, y: obj.y + obj.h }])}"${fillAttr}${strokeAttr}/>`;
        body += shapeTextSvg();
        break;
      case "star":
        body = `<polygon points="${ptsStr(starPoints(obj))}"${fillAttr}${strokeAttr}/>`;
        body += shapeTextSvg();
        break;
      case "sticky":
      case "frame":
      case "caption": {
        const rx = obj.type === "caption" ? 2 : obj.radius;
        body = `<rect x="${obj.x}" y="${obj.y}" width="${obj.w}" height="${obj.h}" rx="${rx}"${fillAttr}${strokeAttr}/>`;
        const top = obj.type === "frame";
        body += textSvg(obj.text ?? "", { x: obj.x, y: top ? obj.y + 4 : obj.y, w: obj.w, h: obj.h }, {
          color: obj.textColor || (obj.type === "frame" ? "#64748b" : obj.type === "sticky" ? "#1f2937" : "#111827"),
          fontSize: obj.fontSize ?? (obj.type === "frame" ? 15 : obj.type === "caption" ? 16 : 18),
          fontFamily: obj.fontFamily,
          bold: obj.bold,
          italic: obj.italic,
          align: obj.type === "sticky" ? "center" : obj.align || "left",
          vertical: obj.type === "sticky" ? "center" : "top",
          padding: obj.type === "sticky" ? 14 : 10,
        });
        break;
      }
      case "bubble":
      case "thought": {
        const ex = obj.x + obj.w * 0.04;
        const ey = obj.y + obj.h * 0.02;
        const ew = obj.w * 0.92;
        const eh = obj.h * 0.8;
        const ecx = ex + ew / 2;
        const ecy = ey + eh / 2;
        const tipX = obj.x + (obj.tailX ?? 0.7) * obj.w;
        const tipY = obj.y + (obj.tailY ?? 0.98) * obj.h;
        body += `<ellipse cx="${ecx}" cy="${ecy}" rx="${ew / 2}" ry="${eh / 2}"${fillAttr}${strokeAttr}/>`;
        if (obj.type === "bubble") {
          const baseY = ey + eh * 0.88;
          const p1 = { x: ecx - ew * 0.14, y: baseY };
          const p2 = { x: ecx + ew * 0.05, y: baseY };
          body += `<polygon points="${ptsStr([p1, { x: tipX, y: tipY }, p2])}"${fillAttr}${strokeAttr}/>`;
        } else {
          for (let i = 0; i < 3; i++) {
            const t = (i + 1) / 4;
            const bx = ecx + (tipX - ecx) * t;
            const by = ey + eh * 0.9 + (tipY - (ey + eh * 0.9)) * t;
            const r = Math.max(3, obj.w * (0.055 - i * 0.012));
            body += `<circle cx="${bx}" cy="${by}" r="${r}"${fillAttr}${strokeAttr}/>`;
          }
        }
        body += textSvg(obj.text ?? "", { x: ex, y: ey, w: ew, h: eh }, {
          color: obj.textColor || "#111827",
          fontSize: obj.fontSize ?? 18,
          fontFamily: obj.fontFamily,
          bold: obj.bold,
          italic: obj.italic,
          align: "center",
          vertical: "center",
          padding: 16,
        });
        break;
      }
      case "line":
      case "arrow": {
        const e = resolveEndpoints(obj, objects);
        if (strokable) {
          const dash = obj.dashed ? ` stroke-dasharray="${Math.max(4, obj.strokeWidth * 3)} ${Math.max(3, obj.strokeWidth * 2)}"` : "";
          body += `<line x1="${e.x1}" y1="${e.y1}" x2="${e.x2}" y2="${e.y2}" stroke="${escapeXml(obj.stroke)}" stroke-width="${obj.strokeWidth}" stroke-linecap="round"${dash}/>`;
          const head = Math.max(9, obj.strokeWidth * 3.4);
          const headSvg = (tipX: number, tipY: number, fromX: number, fromY: number) => {
            const angle = Math.atan2(tipY - fromY, tipX - fromX);
            const spread = 0.42;
            const p1 = { x: tipX - Math.cos(angle - spread) * head, y: tipY - Math.sin(angle - spread) * head };
            const p2 = { x: tipX - Math.cos(angle + spread) * head, y: tipY - Math.sin(angle + spread) * head };
            return `<polygon points="${ptsStr([{ x: tipX, y: tipY }, p1, p2])}" fill="${escapeXml(obj.stroke)}"/>`;
          };
          if (obj.type === "arrow" && obj.arrowStart) body += headSvg(e.x1, e.y1, e.x2, e.y2);
          if (obj.type === "arrow" && obj.arrowEnd !== false) body += headSvg(e.x2, e.y2, e.x1, e.y1);
        }
        break;
      }
      case "path": {
        const nodes = obj.nodes;
        if (nodes && nodes.length > 0) {
          const fmt = (n: BezierNode, i: number) => {
            const px = obj.x + n.x * obj.w;
            const py = obj.y + n.y * obj.h;
            if (i === 0) return `M ${px.toFixed(2)} ${py.toFixed(2)}`;
            return `L ${px.toFixed(2)} ${py.toFixed(2)}`;
          };
          let d = "";
          const count = obj.closed ? nodes.length : nodes.length - 1;
          d += fmt(nodes[0], 0);
          for (let i = 0; i < count; i++) {
            const a = nodes[i];
            const b = nodes[(i + 1) % nodes.length];
            if (a.outX || a.outY || b.inX || b.inY) {
              d += ` C ${(obj.x + (a.x + a.outX) * obj.w).toFixed(2)} ${(obj.y + (a.y + a.outY) * obj.h).toFixed(2)} ${(obj.x + (b.x + b.inX) * obj.w).toFixed(2)} ${(obj.y + (b.y + b.inY) * obj.h).toFixed(2)} ${(obj.x + b.x * obj.w).toFixed(2)} ${(obj.y + b.y * obj.h).toFixed(2)}`;
            } else {
              d += ` L ${(obj.x + b.x * obj.w).toFixed(2)} ${(obj.y + b.y * obj.h).toFixed(2)}`;
            }
          }
          if (obj.closed) d += " Z";
          body = `<path d="${d}"${fillAttr}${strokeAttr}/>`;
        }
        break;
      }
      case "text": {
        body = textSvg(obj.text ?? "", { x: obj.x, y: obj.y, w: obj.w, h: obj.h }, {
          color: obj.textColor || "#111827",
          fontSize: obj.fontSize ?? 36,
          fontFamily: obj.fontFamily,
          bold: obj.bold,
          italic: obj.italic,
          align: obj.align || "left",
          vertical: "top",
          padding: 2,
        });
        break;
      }
      default:
        break;
    }
    if (body) parts.push(`<g opacity="${clamp(obj.opacity, 0, 1)}"${transform}>${body}</g>`);
  }
  parts.push(`</svg>`);
  return parts.join("");
}
