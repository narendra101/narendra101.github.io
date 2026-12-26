import test from "node:test";
import assert from "node:assert/strict";
import { chartObjects, flowchartObjects } from "../src/components/tools/drawing/boardDiagrams";
import { connectorPoints, encodeBends, smoothConnector, distanceToConnector } from "../src/components/tools/drawing/connectors";
import { boardBounds, createBoardLink, readBoardLink, validBoard } from "../src/components/tools/drawing/boardWorkspace";
import { defaultObject } from "../src/components/tools/drawing/types";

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
