import type { Box, VecObject } from "./types";
import type { Point } from "./connectors";

const GAP = 18;
const EPS = 0.01;
type Heading = "left" | "right" | "up" | "down";
const shapeTypes = new Set(["rect", "roundRect", "ellipse", "diamond", "triangle", "star", "sticky", "bubble", "thought", "caption", "image"]);

function obstacle(o: VecObject): Box {
  const angle = (o.rotation || 0) * Math.PI / 180;
  const w = Math.abs(o.w * Math.cos(angle)) + Math.abs(o.h * Math.sin(angle));
  const h = Math.abs(o.w * Math.sin(angle)) + Math.abs(o.h * Math.cos(angle));
  return { x: o.x + (o.w - w) / 2 - GAP, y: o.y + (o.h - h) / 2 - GAP, w: w + GAP * 2, h: h + GAP * 2 };
}

function heading(o: VecObject, norm: Point): Heading {
  const sides = [Math.abs(norm.x), Math.abs(1 - norm.x), Math.abs(norm.y), Math.abs(1 - norm.y)];
  const index = sides.indexOf(Math.min(...sides));
  const angle = (o.rotation || 0) * Math.PI / 180 + [Math.PI, 0, -Math.PI / 2, Math.PI / 2][index];
  return Math.abs(Math.cos(angle)) >= Math.abs(Math.sin(angle)) ? Math.cos(angle) >= 0 ? "right" : "left" : Math.sin(angle) >= 0 ? "down" : "up";
}

function exitPoint(p: Point, o?: VecObject, norm?: Point): Point {
  if (!o) return p;
  const b = obstacle(o), h = heading(o, norm ?? { x: 1, y: 0.5 });
  if (h === "left") return { x: Math.min(p.x - GAP, b.x), y: p.y };
  if (h === "right") return { x: Math.max(p.x + GAP, b.x + b.w), y: p.y };
  if (h === "up") return { x: p.x, y: Math.min(p.y - GAP, b.y) };
  return { x: p.x, y: Math.max(p.y + GAP, b.y + b.h) };
}

export function simplifyElbow(points: Point[]): Point[] {
  const out: Point[] = [];
  for (const p of points) {
    const last = out.at(-1);
    if (last && Math.hypot(p.x - last.x, p.y - last.y) < EPS) continue;
    while (out.length >= 2) {
      const a = out[out.length - 2], b = out[out.length - 1];
      const straight = (Math.abs(a.x - b.x) < EPS && Math.abs(b.x - p.x) < EPS && (b.y - a.y) * (p.y - b.y) >= 0)
        || (Math.abs(a.y - b.y) < EPS && Math.abs(b.y - p.y) < EPS && (b.x - a.x) * (p.x - b.x) >= 0);
      if (!straight) break;
      out.pop();
    }
    out.push(p);
  }
  return out;
}

function crosses(a: Point, b: Point, box: Box): boolean {
  const right = box.x + box.w, bottom = box.y + box.h;
  if (Math.abs(a.y - b.y) < EPS) return a.y > box.y + EPS && a.y < bottom - EPS && Math.max(a.x, b.x) > box.x + EPS && Math.min(a.x, b.x) < right - EPS;
  return a.x > box.x + EPS && a.x < right - EPS && Math.max(a.y, b.y) > box.y + EPS && Math.min(a.y, b.y) < bottom - EPS;
}

/** Route through the rectilinear visibility grid, penalizing turns. */
function routeBetween(start: Point, end: Point, boxes: Box[], preferred: "horizontal" | "vertical"): Point[] {
  const xs = [...new Set([start.x, end.x, ...boxes.flatMap((b) => [b.x, b.x + b.w])])].sort((a, b) => a - b);
  const ys = [...new Set([start.y, end.y, ...boxes.flatMap((b) => [b.y, b.y + b.h])])].sort((a, b) => a - b);
  const width = xs.length, count = width * ys.length;
  const source = ys.indexOf(start.y) * width + xs.indexOf(start.x), target = ys.indexOf(end.y) * width + xs.indexOf(end.x);
  if (source === target) return [start];
  const dist = new Float64Array(count * 2).fill(Infinity), prev = new Int32Array(count * 2).fill(-1);
  const queue: { state: number; cost: number; score: number }[] = [];
  function push(state: number, cost: number) {
    const n = Math.floor(state / 2), item = { state, cost, score: cost + Math.abs(xs[n % width] - end.x) + Math.abs(ys[Math.floor(n / width)] - end.y) };
    let i = queue.length; queue.push(item);
    while (i > 0) { const p = (i - 1) >> 1; if (queue[p].score <= item.score) break; queue[i] = queue[p]; i = p; } queue[i] = item;
  }
  function pop() {
    const root = queue[0], last = queue.pop()!;
    if (queue.length) { let i = 0; while (true) { let c = i * 2 + 1; if (c >= queue.length) break; if (c + 1 < queue.length && queue[c + 1].score < queue[c].score) c++; if (queue[c].score >= last.score) break; queue[i] = queue[c]; i = c; } queue[i] = last; }
    return root;
  }
  const initial = preferred === "horizontal" ? 0 : 1;
  dist[source * 2 + initial] = 0; push(source * 2 + initial, 0);
  while (queue.length) {
    const { state, cost } = pop();
    if (cost !== dist[state]) continue;
    const n = Math.floor(state / 2), dir = state % 2;
    if (n === target) {
      const path: Point[] = [];
      for (let s = state; s !== -1; s = prev[s]) { const k = Math.floor(s / 2); path.push({ x: xs[k % width], y: ys[Math.floor(k / width)] }); }
      return simplifyElbow(path.reverse());
    }
    const x = n % width, y = Math.floor(n / width), a = { x: xs[x], y: ys[y] };
    for (const [nx, ny, nd] of [[x - 1, y, 0], [x + 1, y, 0], [x, y - 1, 1], [x, y + 1, 1]]) {
      if (nx < 0 || nx >= width || ny < 0 || ny >= ys.length) continue;
      const b = { x: xs[nx], y: ys[ny] };
      if (boxes.some((box) => crosses(a, b, box))) continue;
      const next = (ny * width + nx) * 2 + nd, d = cost + Math.abs(b.x - a.x) + Math.abs(b.y - a.y) + (dir === nd ? 0 : 24);
      if (d < dist[next]) { dist[next] = d; prev[next] = state; push(next, d); }
    }
  }
  return simplifyElbow([start, preferred === "horizontal" ? { x: end.x, y: start.y } : { x: start.x, y: end.y }, end]);
}

export function routeElbow(start: Point, end: Point, obj: VecObject, all: VecObject[]): Point[] {
  const from = all.find((o) => o.id === obj.startId), to = all.find((o) => o.id === obj.endId);
  const a = exitPoint(start, from, obj.startNorm), b = exitPoint(end, to, obj.endNorm);
  const minX = Math.min(a.x, b.x) - 120, maxX = Math.max(a.x, b.x) + 120;
  const minY = Math.min(a.y, b.y) - 120, maxY = Math.max(a.y, b.y) + 120;
  const boxes = all.filter((o) => o.id !== obj.id && o.visible !== false && shapeTypes.has(o.type)).map((o) => ({ o, box: obstacle(o) }))
    .filter(({ box }) => box.x < maxX && box.x + box.w > minX && box.y < maxY && box.y + box.h > minY)
    .sort((p, q) => Number(q.o === from || q.o === to) - Number(p.o === from || p.o === to) || Math.hypot(p.box.x - (a.x + b.x) / 2, p.box.y - (a.y + b.y) / 2) - Math.hypot(q.box.x - (a.x + b.x) / 2, q.box.y - (a.y + b.y) / 2))
    .slice(0, 24).map(({ box }) => box);
  const preferred = obj.route === "vertical" ? "vertical" : "horizontal";
  const fixed = obj.elbowFixed;
  let middle: Point[];
  if (fixed) middle = [...routeBetween(a, fixed.a, boxes, preferred), fixed.b, ...routeBetween(fixed.b, b, boxes, preferred)];
  else if (!from && !to && !boxes.length) {
    const mid = preferred === "horizontal" ? (a.x + b.x) / 2 : (a.y + b.y) / 2;
    middle = preferred === "horizontal" ? [a, { x: mid, y: a.y }, { x: mid, y: b.y }, b] : [a, { x: a.x, y: mid }, { x: b.x, y: mid }, b];
  } else middle = routeBetween(a, b, boxes, preferred);
  return simplifyElbow([start, ...middle, end]);
}
