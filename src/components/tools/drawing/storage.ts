import type { BlendMode, Mode, MotionState, PhotoAdjust, StudioDoc, VecObject } from "./types";
import { canvasToBlob } from "./util";

export interface SavedLayerMeta {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  opacity: number;
  blend: BlendMode;
  png: Blob;
}

export interface SavedProject {
  version: 1;
  savedAt: number;
  width: number;
  height: number;
  bg: string;
  activeLayerId: string;
  layers: SavedLayerMeta[];
  objects: VecObject[];
  frames: Blob[];
  activeFrame: number;
  motion: MotionState;
  photo: PhotoAdjust;
  mode: Mode;
}

const DB_NAME = "narendra-drawing-studio";
const STORE = "state";
export const AUTOSAVE_KEY = "autosave";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("This browser does not support IndexedDB."));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open local storage."));
  });
}

export async function idbSet(key: string, value: unknown): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Could not save."));
      tx.onabort = () => reject(tx.error ?? new Error("Could not save."));
    });
  } finally {
    db.close();
  }
}

export async function idbGet<T>(key: string): Promise<T | undefined> {
  const db = await openDb();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const request = tx.objectStore(STORE).get(key);
      request.onsuccess = () => resolve(request.result as T | undefined);
      request.onerror = () => reject(request.error ?? new Error("Could not read local storage."));
    });
  } finally {
    db.close();
  }
}

export async function idbDelete(key: string): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Could not delete."));
    });
  } finally {
    db.close();
  }
}

export async function saveAutosave(project: SavedProject): Promise<void> {
  await idbSet(AUTOSAVE_KEY, project);
}

export async function loadAutosave(): Promise<SavedProject | undefined> {
  const value = await idbGet<SavedProject>(AUTOSAVE_KEY);
  if (!value || value.version !== 1 || !Array.isArray(value.layers)) return undefined;
  return value;
}

export async function clearAutosave(): Promise<void> {
  await idbDelete(AUTOSAVE_KEY);
}

export async function createSavedProject(doc: StudioDoc, motion: MotionState, photo: PhotoAdjust, mode: Mode): Promise<SavedProject> {
  // Capture metadata and start every canvas export before yielding. Edits made
  // while PNG encoding runs must not produce a project from mixed revisions.
  const layerJobs = doc.layers.map((layer) => {
    const metadata = {
      id: layer.id,
      name: layer.name,
      visible: layer.visible,
      locked: layer.locked,
      opacity: layer.opacity,
      blend: layer.blend,
    };
    return canvasToBlob(layer.canvas, "image/png").then((png): SavedLayerMeta => ({ ...metadata, png }));
  });
  const frameJobs = doc.pixelFrames.map((frame) => canvasToBlob(frame, "image/png"));
  const metadata = {
    version: 1 as const,
    savedAt: Date.now(),
    width: doc.width,
    height: doc.height,
    bg: doc.bg,
    activeLayerId: doc.activeLayerId,
    objects: structuredClone(doc.objects),
    activeFrame: doc.activeFrame,
    motion: structuredClone(motion),
    photo: { ...photo },
    mode,
  };
  const [layers, frames] = await Promise.all([Promise.all(layerJobs), Promise.all(frameJobs)]);
  return { ...metadata, layers, frames };
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read data."));
    reader.readAsDataURL(blob);
  });
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  if (!/^data:image\/png;base64,/i.test(dataUrl)) {
    throw new Error("Project layers and frames must be embedded PNG images.");
  }
  const res = await fetch(dataUrl);
  return res.blob();
}

export async function savedProjectToJson(project: SavedProject): Promise<string> {
  const layers = [];
  for (const layer of project.layers) {
    layers.push({
      id: layer.id,
      name: layer.name,
      visible: layer.visible,
      locked: layer.locked,
      opacity: layer.opacity,
      blend: layer.blend,
      png: await blobToDataUrl(layer.png),
    });
  }
  const frames: string[] = [];
  for (const frame of project.frames) frames.push(await blobToDataUrl(frame));
  return JSON.stringify({
    app: "drawing-studio",
    version: 1,
    savedAt: project.savedAt,
    width: project.width,
    height: project.height,
    bg: project.bg,
    activeLayerId: project.activeLayerId,
    layers,
    objects: project.objects,
    frames,
    activeFrame: project.activeFrame,
    motion: project.motion,
    photo: project.photo,
    mode: project.mode,
  });
}

export async function readProjectJson(text: string): Promise<SavedProject> {
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("This file is not a Drawing Studio project.");
  }
  if (!raw || raw.app !== "drawing-studio" || !Array.isArray(raw.layers)) {
    throw new Error("This file is not a Drawing Studio project.");
  }
  const width = Number(raw.width);
  const height = Number(raw.height);
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 16 || height < 16 || width > 4096 || height > 4096) {
    throw new Error("The project has an unsupported canvas size.");
  }
  const rawLayers = raw.layers as Array<Record<string, unknown>>;
  const layers: SavedLayerMeta[] = [];
  for (const layer of rawLayers) {
    if (typeof layer.png !== "string") continue;
    layers.push({
      id: String(layer.id ?? `layer-${layers.length}`),
      name: String(layer.name ?? `Layer ${layers.length + 1}`),
      visible: layer.visible !== false,
      locked: Boolean(layer.locked),
      opacity: Number.isFinite(Number(layer.opacity)) ? Number(layer.opacity) : 1,
      blend: (String(layer.blend ?? "source-over") as BlendMode) || "source-over",
      png: await dataUrlToBlob(layer.png),
    });
  }
  if (layers.length === 0) throw new Error("The project has no layers.");
  const rawFrames = Array.isArray(raw.frames) ? (raw.frames as unknown[]) : [];
  const frames: Blob[] = [];
  for (const frame of rawFrames) {
    if (typeof frame === "string") frames.push(await dataUrlToBlob(frame));
  }
  const motion = (raw.motion ?? {}) as MotionState;
  return {
    version: 1,
    savedAt: Number(raw.savedAt) || Date.now(),
    width,
    height,
    bg: typeof raw.bg === "string" ? raw.bg : "#ffffff",
    activeLayerId: String(raw.activeLayerId ?? layers[layers.length - 1].id),
    layers,
    objects: Array.isArray(raw.objects) ? (raw.objects as VecObject[]) : [],
    frames,
    activeFrame: Number(raw.activeFrame) || 0,
    motion: {
      duration: Number(motion.duration) || 5,
      fps: Number(motion.fps) || 24,
      loop: motion.loop !== false,
      ease: motion.ease || "easeInOut",
      tracks: motion.tracks && typeof motion.tracks === "object" ? motion.tracks : {},
    },
    photo: (raw.photo ?? {}) as PhotoAdjust,
    mode: (typeof raw.mode === "string" ? raw.mode : "paint") as Mode,
  };
}
