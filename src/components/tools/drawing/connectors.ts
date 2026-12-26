import type { Box, ConnectorBend, ConnectorRoute, VecObject } from "./types";

export interface Point { x: number; y: number }

export function encodeBends(start: Point, end: Point, points: Point[]): ConnectorBend[] {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length2 = dx * dx + dy * dy;
  if (length2 < 0.0001) return [];
  return points.map((p) => ({
    along: ((p.x - start.x) * dx + (p.y - start.y) * dy) / length2,
    side: ((p.y - start.y) * dx - (p.x - start.x) * dy) / length2,
  }));
}

export function connectorPoints(start: Point, end: Point, route?: ConnectorRoute, bends?: ConnectorBend[]): Point[] {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  let middle: Point[] = [];
  if (bends?.length) {
    middle = bends.map(({ along, side }) => ({
      x: start.x + along * dx - side * dy,
      y: start.y + along * dy + side * dx,
    }));
  } else if (route === "horizontal") {
    const x = (start.x + end.x) / 2;
    middle = [{ x, y: start.y }, { x, y: end.y }];
  } else if (route === "vertical") {
    const y = (start.y + end.y) / 2;
    middle = [{ x: start.x, y }, { x: end.x, y }];
  } else if (route === "curved") {
    middle = [{ x: start.x + dx * 0.5, y: start.y }, { x: start.x + dx * 0.5, y: end.y }];
  }
  return [start, ...middle, end].filter((p, i, list) =>
    i === 0 || Math.hypot(p.x - list[i - 1].x, p.y - list[i - 1].y) > 0.001
  );
}

/** Sample a smooth Catmull–Rom curve while keeping the editable control points. */
export function smoothConnector(points: Point[]): Point[] {
  if (points.length < 3) return points;
  const result: Point[] = [points[0]];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[Math.max(0, i - 1)], b = points[i];
    const c = points[i + 1], d = points[Math.min(points.length - 1, i + 2)];
    for (let j = 1; j <= 12; j++) {
      const t = j / 12, t2 = t * t, t3 = t2 * t;
      const at = (p: number, q: number, r: number, s: number) =>
        0.5 * (2 * q + (-p + r) * t + (2 * p - 5 * q + 4 * r - s) * t2 + (-p + 3 * q - 3 * r + s) * t3);
      result.push({ x: at(a.x, b.x, c.x, d.x), y: at(a.y, b.y, c.y, d.y) });
    }
  }
  return result;
}

export function distanceToConnector(point: Point, points: Point[]): number {
  let distance = Infinity;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    distance = Math.min(distance, Math.hypot(point.x - a.x - t * dx, point.y - a.y - t * dy));
  }
  return distance;
}

export function connectorLabelBox(obj: VecObject, points: Point[]): Box {
  const lengths = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y));
  let remaining = lengths.reduce((sum, n) => sum + n, 0) / 2;
  let center = points[0] ?? { x: obj.x, y: obj.y };
  for (let i = 0; i < lengths.length; i++) {
    if (remaining <= lengths[i] || i === lengths.length - 1) {
      const t = lengths[i] ? remaining / lengths[i] : 0;
      center = { x: points[i].x + (points[i + 1].x - points[i].x) * t, y: points[i].y + (points[i + 1].y - points[i].y) * t };
      break;
    }
    remaining -= lengths[i];
  }
  const size = obj.fontSize ?? 18;
  const lines = (obj.text || "").split("\n");
  const w = Math.max(52, Math.max(...lines.map((line) => line.length)) * size * 0.62 + 20);
  const h = Math.max(size * 1.5 + 8, lines.length * size * 1.3 + 12);
  return { x: center.x - w / 2, y: center.y - h / 2, w, h };
}
