import { defaultObject } from "./types";
import type { Box, StudioDoc, VecObject } from "./types";
import { ctx2d, makeCanvas, uid } from "./util";

function arrowBetween(startId: string, endId: string, stroke = "#94a3b8"): VecObject {
  return defaultObject("arrow", {
    id: uid("obj"),
    x: 0,
    y: 0,
    w: 10,
    h: 10,
    fill: "none",
    stroke,
    strokeWidth: 2,
    startId,
    endId,
    arrowEnd: true,
  });
}

export function whiteboardTemplate(kind: "flowchart" | "kanban" | "mindmap", docW: number, docH: number): VecObject[] {
  const cx = Math.round(docW / 2);
  if (kind === "flowchart") {
    const mk = (type: "ellipse" | "roundRect" | "diamond", patch: Partial<VecObject>) =>
      defaultObject(type, { id: uid("obj"), strokeWidth: 2, fontSize: 18, align: "center", ...patch });
    const start = mk("ellipse", { x: cx - 80, y: 46, w: 160, h: 64, fill: "#dbeafe", stroke: "#2563eb", text: "Start", textColor: "#1e3a8a" });
    const step1 = mk("roundRect", { x: cx - 95, y: 176, w: 190, h: 72, fill: "#1e293b", stroke: "#94a3b8", text: "Step 1", textColor: "#e2e8f0", radius: 12 });
    const decision = mk("diamond", { x: cx - 115, y: 314, w: 230, h: 126, fill: "#fef3c7", stroke: "#d97706", text: "Decision?", textColor: "#78350f" });
    const yes = mk("roundRect", { x: cx - 285, y: 514, w: 200, h: 72, fill: "#dcfce7", stroke: "#16a34a", text: "Yes branch", textColor: "#14532d", radius: 12 });
    const no = mk("roundRect", { x: cx + 85, y: 514, w: 200, h: 72, fill: "#fee2e2", stroke: "#dc2626", text: "No branch", textColor: "#7f1d1d", radius: 12 });
    const end = mk("ellipse", { x: cx - 80, y: 658, w: 160, h: 64, fill: "#e0e7ff", stroke: "#4f46e5", text: "End", textColor: "#312e81" });
    return [
      start,
      step1,
      decision,
      yes,
      no,
      end,
      arrowBetween(start.id, step1.id),
      arrowBetween(step1.id, decision.id),
      arrowBetween(decision.id, yes.id),
      arrowBetween(decision.id, no.id),
      arrowBetween(yes.id, end.id),
      arrowBetween(no.id, end.id),
    ];
  }
  if (kind === "kanban") {
    const margin = 48;
    const gap = 24;
    const colW = Math.max(180, (docW - margin * 2 - gap * 2) / 3);
    const colH = Math.min(540, docH - 140);
    const columns = ["To do", "In progress", "Done"];
    const noteColors = ["#ffe08a", "#bfdbfe", "#bbf7d0", "#fecaca", "#e9d5ff"];
    const notes = [
      ["Sketch the idea", "Collect references", "Write the brief"],
      ["Build the draft", "Review the flow", "Polish the details"],
      ["Check the result", "Share with the team", "Ship it"],
    ];
    const frames: VecObject[] = [];
    const stickies: VecObject[] = [];
    columns.forEach((title, c) => {
      const x = margin + c * (colW + gap);
      frames.push(
        defaultObject("frame", {
          id: uid("obj"),
          x,
          y: 64,
          w: colW,
          h: colH,
          fill: "#161d29",
          stroke: "#334155",
          strokeWidth: 2,
          radius: 14,
          text: title,
          fontSize: 18,
          bold: true,
          textColor: "#cbd5e1",
          align: "left",
          name: title,
        }),
      );
      notes[c].forEach((text, n) => {
        const noteW = Math.min(200, colW - 36);
        stickies.push(
          defaultObject("sticky", {
            id: uid("obj"),
            x: x + 18,
            y: 122 + n * 138,
            w: noteW,
            h: 118,
            fill: noteColors[(c * 3 + n) % noteColors.length],
            text,
            fontSize: 17,
            name: text,
          }),
        );
      });
    });
    return [...frames, ...stickies];
  }
  const cy = Math.round(docH / 2);
  const center = defaultObject("ellipse", {
    id: uid("obj"),
    x: cx - 95,
    y: cy - 42,
    w: 190,
    h: 84,
    fill: "#ffedd5",
    stroke: "#f97316",
    strokeWidth: 2.5,
    text: "Main idea",
    fontSize: 20,
    bold: true,
    align: "center",
    textColor: "#7c2d12",
  });
  const branches: VecObject[] = [];
  const labels = ["Goals", "Notes", "Tasks", "Ideas"];
  const colors = ["#dbeafe", "#dcfce7", "#fef3c7", "#fce7f3"];
  const offsets = [
    [-Math.min(330, docW * 0.28), -190],
    [Math.min(170, docW * 0.16), -190],
    [-Math.min(330, docW * 0.28), 130],
    [Math.min(170, docW * 0.16), 130],
  ];
  labels.forEach((label, i) => {
    const [dx, dy] = offsets[i];
    branches.push(
      defaultObject("roundRect", {
        id: uid("obj"),
        x: cx + dx,
        y: cy + dy,
        w: 170,
        h: 68,
        fill: colors[i],
        stroke: "#64748b",
        strokeWidth: 2,
        radius: 14,
        text: label,
        fontSize: 18,
        align: "center",
        textColor: "#334155",
      }),
    );
  });
  return [center, ...branches, ...branches.map((b) => arrowBetween(center.id, b.id, "#f97316"))];
}

export function comicPanels(kind: "splash" | "grid2x2" | "rows3" | "top1bottom2" | "top2bottom1", docW: number, docH: number): VecObject[] {
  const m = Math.max(24, Math.round(Math.min(docW, docH) * 0.045));
  const g = Math.max(10, Math.round(m * 0.42));
  const x0 = m;
  const y0 = m;
  const w = docW - m * 2;
  const h = docH - m * 2;
  const halfW = (w - g) / 2;
  const halfH = (h - g) / 2;
  const thirdH = (h - g * 2) / 3;
  const cells: Box[] = [];
  if (kind === "splash") cells.push({ x: x0, y: y0, w, h });
  else if (kind === "grid2x2") {
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) cells.push({ x: x0 + c * (halfW + g), y: y0 + r * (halfH + g), w: halfW, h: halfH });
  } else if (kind === "rows3") {
    for (let r = 0; r < 3; r++) cells.push({ x: x0, y: y0 + r * (thirdH + g), w, h: thirdH });
  } else if (kind === "top1bottom2") {
    cells.push({ x: x0, y: y0, w, h: halfH });
    cells.push({ x: x0, y: y0 + halfH + g, w: halfW, h: halfH });
    cells.push({ x: x0 + halfW + g, y: y0 + halfH + g, w: halfW, h: halfH });
  } else {
    cells.push({ x: x0, y: y0, w: halfW, h: halfH });
    cells.push({ x: x0 + halfW + g, y: y0, w: halfW, h: halfH });
    cells.push({ x: x0, y: y0 + halfH + g, w, h: halfH });
  }
  const stroke = Math.max(3, Math.round(docW / 340));
  return cells.map((cell) =>
    defaultObject("frame", {
      id: uid("obj"),
      x: Math.round(cell.x),
      y: Math.round(cell.y),
      w: Math.round(cell.w),
      h: Math.round(cell.h),
      fill: "#ffffff",
      stroke: "#111827",
      strokeWidth: stroke,
      radius: 0,
      name: "Panel",
      text: "",
    }),
  );
}

export function makeSampleArtwork(): HTMLCanvasElement {
  const canvas = makeCanvas(1200, 800);
  const ctx = ctx2d(canvas);
  const sky = ctx.createLinearGradient(0, 0, 0, 800);
  sky.addColorStop(0, "#0f172a");
  sky.addColorStop(0.45, "#7c2d12");
  sky.addColorStop(0.75, "#fb923c");
  sky.addColorStop(1, "#fde68a");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1200, 800);
  ctx.fillStyle = "rgba(255,236,179,0.95)";
  ctx.beginPath();
  ctx.arc(840, 330, 110, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1e293b";
  ctx.beginPath();
  ctx.moveTo(0, 620);
  ctx.lineTo(260, 430);
  ctx.lineTo(470, 610);
  ctx.lineTo(700, 400);
  ctx.lineTo(980, 640);
  ctx.lineTo(1200, 500);
  ctx.lineTo(1200, 800);
  ctx.lineTo(0, 800);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.moveTo(0, 720);
  ctx.lineTo(360, 590);
  ctx.lineTo(640, 730);
  ctx.lineTo(900, 600);
  ctx.lineTo(1200, 730);
  ctx.lineTo(1200, 800);
  ctx.lineTo(0, 800);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.font = "700 54px Manrope, sans-serif";
  ctx.fillText("Sample photo", 60, 120);
  ctx.font = "500 22px Manrope, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.fillText("Try the Photo adjustments on this image", 60, 160);
  return canvas;
}

export function docW(doc: StudioDoc): number {
  return doc.width;
}
