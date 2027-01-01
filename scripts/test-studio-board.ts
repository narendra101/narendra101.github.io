import test from "node:test";
import assert from "node:assert/strict";
import { chartObjects, flowchartObjects } from "../src/components/tools/drawing/boardDiagrams";
import { connectorPoints, encodeBends, smoothConnector, distanceToConnector } from "../src/components/tools/drawing/connectors";
import { boardBounds, createBoardLink, readBoardLink, validBoard } from "../src/components/tools/drawing/boardWorkspace";
import { defaultObject } from "../src/components/tools/drawing/types";
import { routeElbow } from "../src/components/tools/drawing/elbowRouting";
import { resolveConnector } from "../src/components/tools/drawing/vector";

test("flowcharts create editable shapes and bound connectors", () => {
  const objects = flowchartObjects("flowchart LR\nA[Start] -->|yes| B{Ready?}\nB -.-> C((Done))");
  assert.equal(objects.length, 5);
  assert.deepEqual(objects.slice(0, 3).map((o) => o.type), ["rect", "diamond", "ellipse"]);
  assert.equal(objects[3].startId, objects[0].id);
  assert.equal(objects[3].endId, objects[1].id);
  assert.equal(objects[4].lineStyle, "dashed");
  assert.throws(() => flowchartObjects("unsupported input"));
});

test("charts produce editable objects and reject invalid radar data", () => {
  for (const kind of ["bar", "line", "radar"] as const) {
    const objects = chartObjects("A,3\nB,5\nC,2", kind);
    assert.ok(objects.some((o) => o.type === "text"));
    assert.ok(objects.some((o) => o.type === "line"));
  }
  assert.throws(() => chartObjects("A,1\nB,2", "radar"));
});

test("connector bends round trip and curved routes retain endpoints", () => {
  const start = { x: 10, y: 20 }, end = { x: 110, y: 20 }, middle = { x: 60, y: 45 };
  const points = connectorPoints(start, end, "straight", encodeBends(start, end, [middle]));
  assert.deepEqual(points, [start, middle, end]);
  const curve = smoothConnector(connectorPoints(start, end, "curved"));
  assert.deepEqual(curve[0], start);
  assert.deepEqual(curve.at(-1), end);
  assert.ok(distanceToConnector(curve[10], curve) < 0.001);
});

test("curved arrows bend for horizontal and vertical endpoints", () => {
  for (const end of [{ x: 100, y: 0 }, { x: 0, y: 100 }]) {
    const points = connectorPoints({ x: 0, y: 0 }, end, "curved");
    assert.equal(points.length, 3);
    assert.ok(Math.abs(points[1].x * end.y - points[1].y * end.x) > 0);
    assert.deepEqual(smoothConnector(points).at(-1), end);
  }
});

function orthogonal(points: { x: number; y: number }[]) {
  for (let i = 1; i < points.length; i++) assert.ok(Math.abs(points[i].x - points[i - 1].x) < 0.01 || Math.abs(points[i].y - points[i - 1].y) < 0.01);
}

test("elbow routes leave bound sides and reroute when shapes move", () => {
  const a = defaultObject("rect", { id: "a", x: 0, y: 0, w: 100, h: 80 });
  const b = defaultObject("rect", { id: "b", x: 350, y: 150, w: 100, h: 80 });
  const arrow = defaultObject("arrow", { id: "arrow", route: "elbow", startId: "a", endId: "b", startNorm: { x: 1, y: 0.5 }, endNorm: { x: 0.5, y: 0 } });
  const objects = [a, b, arrow];
  const first = resolveConnector(arrow, objects);
  orthogonal(first);
  assert.deepEqual(first[0], { x: 100, y: 40 });
  assert.ok(first[1].x > 100 && first[1].y === 40);
  assert.deepEqual(first.at(-1), { x: 400, y: 150 });
  b.y += 100;
  const second = resolveConnector(arrow, objects);
  orthogonal(second);
  assert.deepEqual(second.at(-1), { x: 400, y: 250 });
  assert.notDeepEqual(first, second);
});

test("elbow routing avoids intervening shapes and retains a fixed segment", () => {
  const obstacle = defaultObject("rect", { id: "block", x: 100, y: -30, w: 100, h: 60 });
  const arrow = defaultObject("arrow", { id: "arrow", route: "elbow" });
  const points = routeElbow({ x: 0, y: 0 }, { x: 300, y: 0 }, arrow, [obstacle]);
  orthogonal(points);
  assert.ok(points.some((p) => Math.abs(p.y) >= 48));
  arrow.elbowFixed = { a: { x: 50, y: 90 }, b: { x: 250, y: 90 } };
  const fixed = routeElbow({ x: 0, y: 0 }, { x: 300, y: 0 }, arrow, [obstacle]);
  orthogonal(fixed);
  assert.ok(fixed.some((p) => p.y === 90));
});

test("board bounds and share snapshots preserve native objects", async () => {
  const obj = defaultObject("rect", { id: "a", x: -100, y: -50, w: 80, h: 40 });
  assert.deepEqual(boardBounds([obj]), { x: -100, y: -50, w: 80, h: 40 });
  const board = { version: 1 as const, background: "#ffffff", objects: [obj] };
  assert.ok(validBoard(board));
  assert.equal(validBoard({ ...board, objects: [{ ...obj, text: 42 }] }), false);
  assert.equal(validBoard({ ...board, objects: [{ ...obj, imageCrop: { x: 1, y: 0, w: 1, h: 1 } }] }), false);
  const original = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { configurable: true, value: { location: { href: "https://example.com/tools/drawing-studio/" } } });
  try {
    const url = new URL(await createBoardLink(board));
    assert.deepEqual(await readBoardLink(url.hash), board);
  } finally {
    if (original) Object.defineProperty(globalThis, "window", original);
    else Reflect.deleteProperty(globalThis, "window");
  }
});
