import { defaultObject } from "./types";
import type { VecObject } from "./types";
import { uid } from "./util";

/** Import the common Mermaid flowchart syntax as editable Studio objects. */
export function flowchartObjects(source: string): VecObject[] {
  if (source.length > 100000) throw new Error("This flowchart is too large.");
  const lines = source.replace(/%%[^\n]*/g, "").split(/[\n;]/).map((s) => s.trim()).filter(Boolean);
  const header = lines.shift()?.match(/^(?:flowchart|graph)\s+(TD|TB|BT|LR|RL)\b/i);
  if (!header) throw new Error("Start with a flowchart direction such as flowchart TD.");
  const direction = header[1].toUpperCase();
  const nodes = new Map<string, { id: string; label: string; type: "rect" | "diamond" | "ellipse"; rank: number }>();
  const edges: { from: string; to: string; label: string; dashed: boolean; arrow: boolean }[] = [];
  function node(token: string): string {
    const match = token.trim().match(/^([\w-]+)(?:\(\((.*?)\)\)|\[(.*?)\]|\{(.*?)\}|\((.*?)\))?$/);
    if (!match) throw new Error("Unsupported flowchart node: " + token.slice(0, 60));
    const id = match[1], label = match[2] ?? match[3] ?? match[4] ?? match[5];
    const type = match[2] !== undefined || match[5] !== undefined ? "ellipse" : match[4] !== undefined ? "diamond" : "rect";
    const old = nodes.get(id);
    if (!old) nodes.set(id, { id: uid("obj"), label: label ?? id, type, rank: 0 });
    else if (label !== undefined) { old.label = label; old.type = type; }
    return id;
  }
  for (const line of lines) {
    const tokens = line.split(/\s*(-->|---|-\.->|==>)\s*(?:\|([^|]*)\|\s*)?/);
    let from = node(tokens[0]);
    for (let i = 1; i < tokens.length; i += 3) {
      const op = tokens[i], label = tokens[i + 1] ?? "", to = node(tokens[i + 2] ?? "");
      edges.push({ from, to, label, dashed: op === "-.->", arrow: op !== "---" });
      from = to;
    }
    if (nodes.size > 250 || edges.length > 500) throw new Error("This flowchart is too large.");
  }
  if (!nodes.size) throw new Error("Add at least one node.");
  // Bound the relaxation so cycles remain usable.
  for (let pass = 0; pass < Math.min(nodes.size, 20); pass++) {
    let changed = false;
    for (const edge of edges) {
      const a = nodes.get(edge.from)!, b = nodes.get(edge.to)!;
      if (a !== b && b.rank < a.rank + 1 && b.rank < 20) { b.rank = a.rank + 1; changed = true; }
    }
    if (!changed) break;
  }
  const lanes = new Map<number, number>();
  const objects: VecObject[] = [];
  for (const n of nodes.values()) {
    const lane = lanes.get(n.rank) ?? 0; lanes.set(n.rank, lane + 1);
    const rank = direction === "BT" || direction === "RL" ? -n.rank : n.rank;
    const horizontal = direction === "LR" || direction === "RL";
    const x = horizontal ? rank * 230 : lane * 210, y = horizontal ? lane * 150 : rank * 170;
    objects.push(defaultObject(n.type, { id: n.id, x, y, w: 160, h: 84, text: n.label, fontSize: 18,
      fill: "#e0e7ff", stroke: "#4338ca", textColor: "#1e1b4b", align: "center", name: n.label, radius: n.type === "rect" ? 8 : 0 }));
  }
  for (const edge of edges) {
    const a = objects.find((o) => o.id === nodes.get(edge.from)!.id)!, b = objects.find((o) => o.id === nodes.get(edge.to)!.id)!;
    objects.push(defaultObject(edge.arrow ? "arrow" : "line", { id: uid("obj"), x: a.x + a.w / 2, y: a.y + a.h / 2,
      w: b.x + b.w / 2 - a.x - a.w / 2, h: b.y + b.h / 2 - a.y - a.h / 2,
      startId: a.id, endId: b.id, text: edge.label, stroke: "#6366f1", lineStyle: edge.dashed ? "dashed" : "solid",
      route: direction === "LR" || direction === "RL" ? "horizontal" : "vertical" }));
  }
  return objects;
}

/** Create editable chart objects from label,value rows. */
export function chartObjects(source: string, kind: "bar" | "line" | "radar"): VecObject[] {
  if (source.length > 100000) throw new Error("This chart is too large.");
  const rows = source.split(/\n/).map((s) => s.trim()).filter(Boolean).map((s) => {
    const parts = s.split(/[\t,]/);
    return { label: parts[0]?.trim(), value: Number(parts[1]?.trim()) };
  }).filter((r) => r.label && Number.isFinite(r.value));
  if (rows.length < 2 || rows.length > 30 || rows.some((r) => r.value < 0)) throw new Error("Use 2–30 label,value rows with nonnegative numbers.");
  const max = Math.max(1, ...rows.map((r) => r.value));
  const out: VecObject[] = [];
  const line = (x: number, y: number, x2: number, y2: number, stroke = "#64748b") => {
    out.push(defaultObject("line", { id: uid("obj"), x, y, w: x2 - x, h: y2 - y, stroke, strokeWidth: 2 }));
  };
  const label = (text: string, x: number, y: number) => out.push(defaultObject("text", { id: uid("obj"), x, y, w: 100, h: 26, text, fontSize: 15, textColor: "#64748b" }));
  if (kind === "radar") {
    if (rows.length < 3) throw new Error("Radar charts need at least three rows.");
    const center = { x: 220, y: 220 }, radius = 155;
    const points = rows.map((r, i) => {
      const a = -Math.PI / 2 + i * Math.PI * 2 / rows.length;
      const x = center.x + Math.cos(a) * radius, y = center.y + Math.sin(a) * radius;
      line(center.x, center.y, x, y); label(r.label, x, y);
      return { x: center.x + Math.cos(a) * radius * r.value / max, y: center.y + Math.sin(a) * radius * r.value / max };
    });
    points.forEach((p, i) => { const q = points[(i + 1) % points.length]; line(p.x, p.y, q.x, q.y, "#6366f1"); });
  } else {
    const width = Math.max(360, rows.length * 70), height = 260, step = width / rows.length;
    line(0, 0, 0, height); line(0, height, width, height);
    const points = rows.map((r, i) => ({ x: (i + 0.5) * step, y: height - r.value / max * height }));
    rows.forEach((r, i) => {
      const p = points[i]; label(r.label, p.x - 24, height + 8);
      if (kind === "bar") out.push(defaultObject("rect", { id: uid("obj"), x: p.x - step * 0.3, y: p.y, w: step * 0.6, h: height - p.y, fill: "#818cf8", stroke: "#4f46e5" }));
      else if (i) line(points[i - 1].x, points[i - 1].y, p.x, p.y, "#6366f1");
    });
  }
  return out;
}
