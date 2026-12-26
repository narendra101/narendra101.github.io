import type { Box, VecObject } from "./types";
import { boundsOf, drawObject, objectsToSvg } from "./vector";
import { downloadBlob } from "./util";
import { preloadBoardImages } from "./boardImages";

export interface BoardLibraryItem { id: string; name: string; objects: VecObject[] }
export interface BoardSnapshot { version: 1; background: string; objects: VecObject[] }

const TYPES = new Set(["rect", "roundRect", "ellipse", "diamond", "triangle", "star", "line", "arrow", "path", "text", "sticky", "frame", "bubble", "thought", "caption", "image"]);

export function validBoard(value: unknown): value is BoardSnapshot {
  if (!value || typeof value !== "object") return false;
  const board = value as BoardSnapshot;
  return board.version === 1 && typeof board.background === "string" && /^(#[\da-f]{6}|transparent)$/i.test(board.background)
    && Array.isArray(board.objects) && board.objects.length <= 5000 && board.objects.every((o) =>
      o && typeof o.id === "string" && TYPES.has(o.type) && [o.x, o.y, o.w, o.h, o.rotation, o.opacity, o.strokeWidth].every((n) => Number.isFinite(n) && Math.abs(n) < 1e8)
      && typeof o.fill === "string" && typeof o.stroke === "string"
      && [o.name, o.text, o.fontFamily, o.textColor, o.groupId, o.startId, o.endId].every((s) => s == null || typeof s === "string")
      && (o.nodes == null || (Array.isArray(o.nodes) && o.nodes.length <= 10000 && o.nodes.every((n) => n && [n.x, n.y, n.inX, n.inY, n.outX, n.outY].every(Number.isFinite))))
      && (o.bends == null || (Array.isArray(o.bends) && o.bends.length <= 10000 && o.bends.every((b) => b && [b.along, b.side].every(Number.isFinite))))
      && (o.elbowFixed == null || (o.elbowFixed.a && o.elbowFixed.b && [o.elbowFixed.a.x, o.elbowFixed.a.y, o.elbowFixed.b.x, o.elbowFixed.b.y].every(Number.isFinite)
        && (Math.abs(o.elbowFixed.a.x - o.elbowFixed.b.x) < 0.01 || Math.abs(o.elbowFixed.a.y - o.elbowFixed.b.y) < 0.01)))
      && (o.imageCrop == null || ([o.imageCrop.x, o.imageCrop.y, o.imageCrop.w, o.imageCrop.h].every((n) => Number.isFinite(n) && n >= 0 && n <= 1) && o.imageCrop.w > 0 && o.imageCrop.h > 0 && o.imageCrop.x + o.imageCrop.w <= 1.000001 && o.imageCrop.y + o.imageCrop.h <= 1.000001))
      && (!o.imageData || /^data:image\/(png|jpeg|webp);base64,/.test(o.imageData)));
}

function openLibrary(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("studio-board-library", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("library");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error("Library storage is blocked."));
  });
}

export async function readBoardLibrary(): Promise<BoardLibraryItem[]> {
  const db = await openLibrary();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("library", "readonly");
    const req = tx.objectStore("library").get("items");
    req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
    tx.onabort = () => { db.close(); reject(tx.error); };
  });
}

export async function writeBoardLibrary(items: BoardLibraryItem[]): Promise<void> {
  const db = await openLibrary();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("library", "readwrite");
    tx.objectStore("library").put(items, "items");
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onabort = () => { db.close(); reject(tx.error); };
    tx.onerror = () => reject(tx.error);
  });
}

export function boardBounds(objects: VecObject[]): Box {
  const boxes = objects.filter((o) => o.visible !== false).map((o) => {
    const b = boundsOf(o, objects);
    if (!o.rotation || o.type === "line" || o.type === "arrow") return b;
    const angle = o.rotation * Math.PI / 180;
    const w = Math.abs(b.w * Math.cos(angle)) + Math.abs(b.h * Math.sin(angle));
    const h = Math.abs(b.w * Math.sin(angle)) + Math.abs(b.h * Math.cos(angle));
    return { x: b.x + (b.w - w) / 2, y: b.y + (b.h - h) / 2, w, h };
  });
  if (!boxes.length) return { x: 0, y: 0, w: 1280, h: 800 };
  const x = Math.min(...boxes.map((b) => b.x)), y = Math.min(...boxes.map((b) => b.y));
  return { x, y, w: Math.max(1, Math.max(...boxes.map((b) => b.x + b.w)) - x), h: Math.max(1, Math.max(...boxes.map((b) => b.y + b.h)) - y) };
}

export function renderBoardRegion(objects: VecObject[], box: Box, background: string, scale = 1, includeFrames = false): HTMLCanvasElement {
  const ratio = Math.min(scale, 4096 / Math.max(box.w, box.h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(box.w * ratio));
  canvas.height = Math.max(1, Math.ceil(box.h * ratio));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas export is unavailable.");
  if (background !== "transparent") { ctx.fillStyle = background; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  ctx.scale(ratio, ratio);
  ctx.translate(-box.x, -box.y);
  for (const obj of objects) if ((includeFrames || obj.type !== "frame") && obj.visible !== false) drawObject(ctx, obj, objects);
  return canvas;
}

export async function exportBoardFile(objects: VecObject[], background: string, format: "png" | "svg") {
  await preloadBoardImages(objects.map((o) => o.imageData));
  const bounds = boardBounds(objects);
  const box = { x: bounds.x - 24, y: bounds.y - 24, w: bounds.w + 48, h: bounds.h + 48 };
  if (format === "svg") {
    const shifted = objects.map((o) => ({ ...o, x: o.x - box.x, y: o.y - box.y }));
    downloadBlob(new Blob([objectsToSvg(shifted, Math.ceil(box.w), Math.ceil(box.h), background)], { type: "image/svg+xml" }), "studio-board.svg");
  } else {
    const canvas = renderBoardRegion(objects, box, background, 2, true);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => b ? resolve(b) : reject(new Error("PNG export failed.")), "image/png"));
    downloadBlob(blob, "studio-board.png");
  }
}

export async function exportBoardFrames(objects: VecObject[], background: string) {
  const frames = objects.filter((o) => o.type === "frame" && o.visible !== false);
  if (!frames.length) throw new Error("Add a frame first.");
  await preloadBoardImages(objects.map((o) => o.imageData));
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  for (const frame of frames) {
    const canvas = renderBoardRegion(objects, frame, background === "transparent" ? "#ffffff" : background);
    const image = await pdf.embedPng(canvas.toDataURL("image/png"));
    const scale = Math.min(1, 14400 / Math.max(frame.w, frame.h));
    const width = Math.max(1, frame.w * scale), height = Math.max(1, frame.h * scale);
    pdf.addPage([width, height]).drawImage(image, { x: 0, y: 0, width, height });
  }
  downloadBlob(new Blob([new Uint8Array(await pdf.save())], { type: "application/pdf" }), "studio-board-frames.pdf");
}

function encode(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function createBoardLink(board: BoardSnapshot): Promise<string> {
  const json = JSON.stringify(board);
  if (json.length > 8_000_000) throw new Error("Board is too large for a link. Save a project file instead.");
  let bytes = new TextEncoder().encode(json);
  let format = "plain";
  if (typeof CompressionStream !== "undefined") {
    bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
    format = "gzip";
  }
  const payload = format + "." + encode(bytes);
  if (payload.length > 120_000) throw new Error("Board is too large for a link. Save a project file instead.");
  const url = new URL(window.location.href);
  url.hash = "studio-board=" + payload;
  return url.toString();
}

export async function readBoardLink(hash: string): Promise<BoardSnapshot> {
  const payload = hash.slice("#studio-board=".length);
  if (payload.length > 120_000) throw new Error("Shared board is too large.");
  const split = payload.indexOf(".");
  const format = payload.slice(0, split);
  const binary = atob(payload.slice(split + 1).replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  let text: string;
  if (format === "plain") text = new TextDecoder().decode(bytes);
  else {
    if (format !== "gzip" || typeof DecompressionStream === "undefined") throw new Error("Unsupported board link.");
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.length;
        if (size > 8_000_000) throw new Error("Shared board is too large.");
        chunks.push(part.value);
      }
    } finally { await reader.cancel().catch(() => {}); }
    const joined = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { joined.set(chunk, offset); offset += chunk.length; }
    text = new TextDecoder().decode(joined);
  }
  const board: unknown = JSON.parse(text);
  if (!validBoard(board)) throw new Error("Invalid shared board.");
  return board;
}
