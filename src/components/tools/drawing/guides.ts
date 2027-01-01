import type { Box } from "./types";

export interface AlignmentGuides { x?: number; y?: number }

export function alignToGuides(moving: Box, targets: Box[], tolerance: number): { dx: number; dy: number; guides: AlignmentGuides } {
  const xs = [moving.x, moving.x + moving.w / 2, moving.x + moving.w];
  const ys = [moving.y, moving.y + moving.h / 2, moving.y + moving.h];
  let dx = 0, dy = 0, bestX = tolerance, bestY = tolerance;
  const guides: AlignmentGuides = {};
  for (const box of targets) {
    for (const target of [box.x, box.x + box.w / 2, box.x + box.w]) {
      for (const x of xs) {
        const delta = target - x;
        if (Math.abs(delta) <= bestX) { bestX = Math.abs(delta); dx = delta; guides.x = target; }
      }
    }
    for (const target of [box.y, box.y + box.h / 2, box.y + box.h]) {
      for (const y of ys) {
        const delta = target - y;
        if (Math.abs(delta) <= bestY) { bestY = Math.abs(delta); dy = delta; guides.y = target; }
      }
    }
  }
  return { dx, dy, guides };
}
