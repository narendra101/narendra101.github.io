import { useCallback, useEffect, useRef, useState } from "react";
import { Excalidraw, languages, serializeAsJSON } from "@excalidraw/excalidraw";
import type { AppState, BinaryFiles, ExcalidrawImperativeAPI, ExcalidrawInitialDataState, LibraryItems } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import "@excalidraw/excalidraw/index.css";
import { ArrowLeft, BookOpen } from "lucide-react";
import { createSceneLink, readSceneLink } from "./excalidrawShare";

// Serve the editor's fonts with the application, including on offline/local installs.
if (typeof window !== "undefined") {
  (window as Window & { EXCALIDRAW_ASSET_PATH?: string }).EXCALIDRAW_ASSET_PATH = "/excalidraw-assets/";
}

function openStore(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("drawing-studio-excalidraw", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("workspace");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Local storage is blocked"));
  });
}

async function readEntry<T>(key: string): Promise<T | undefined> {
  const db = await openStore();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("workspace", "readonly");
    const request = tx.objectStore("workspace").get(key);
    request.onsuccess = () => resolve(request.result as T | undefined);
    request.onerror = () => reject(request.error);
    tx.oncomplete = () => db.close();
    tx.onabort = () => { db.close(); reject(tx.error); };
  });
}

async function writeEntry(key: string, value: unknown): Promise<void> {
  const db = await openStore();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("workspace", "readwrite");
    tx.objectStore("workspace").put(value, key);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onabort = () => { db.close(); reject(tx.error); };
    tx.onerror = () => reject(tx.error);
  });
}

type SceneSnapshot = { elements: readonly ExcalidrawElement[]; appState: AppState; files: BinaryFiles };

export default function ExcalidrawWorkspace({ onClose }: { onClose: () => void }) {
  const [sharedView] = useState(() => window.location.hash.startsWith("#drawing="));
  const [initialData, setInitialData] = useState<ExcalidrawInitialDataState | null>(null);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState("Stored on this device");
  const [guide, setGuide] = useState(false);
  const [language, setLanguage] = useState(() => {
    try {
      const saved = localStorage.getItem("drawing-studio-language");
      return languages.some((item) => item.code === saved) ? saved! : "en";
    } catch { return "en"; }
  });
  const [shareLink, setShareLink] = useState("");
  const [presenting, setPresenting] = useState(false);
  const [exportMenu, setExportMenu] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [frames, setFrames] = useState<ExcalidrawElement[]>([]);
  const [frameIndex, setFrameIndex] = useState(0);
  const api = useRef<ExcalidrawImperativeAPI | null>(null);
  const canSave = useRef(!sharedView);
  const latest = useRef<SceneSnapshot | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(true);
  const revision = useRef(0);
  const sceneFingerprint = useRef("");
  const captureApi = useCallback((instance: ExcalidrawImperativeAPI) => { api.current = instance; }, []);

  useEffect(() => {
    mounted.current = true;
    let cancelled = false;
    const scenePromise = sharedView ? readSceneLink(window.location.hash) : readEntry<string>("scene");
    Promise.all([scenePromise, readEntry<LibraryItems>("library")])
      .then(([scene, libraryItems]) => {
        if (cancelled) return;
        setInitialData({ ...(scene ? JSON.parse(scene) as ExcalidrawInitialDataState : {}), libraryItems });
        if (sharedView) setStatus("Read-only snapshot");
      })
      .catch(() => {
        canSave.current = false;
        if (!cancelled) setStatus(sharedView ? "Shared link could not be opened." : "Local restore failed. Export a file to keep your work.");
      })
      .finally(() => { if (!cancelled) setReady(true); });
    return () => { cancelled = true; mounted.current = false; };
  }, [sharedView]);

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const snapshot = latest.current;
    if (!snapshot || !canSave.current) return;
    const version = revision.current;
    try {
      const json = serializeAsJSON(snapshot.elements, snapshot.appState, snapshot.files, "local");
      await writeEntry("scene", json);
      if (mounted.current && version === revision.current) setStatus("Saved on this device");
    } catch {
      if (mounted.current) setStatus("Local save failed. Export a scene file.");
    }
  }, []);

  useEffect(() => {
    const beforeUnload = () => { void flush(); };
    window.addEventListener("pagehide", beforeUnload);
    return () => {
      window.removeEventListener("pagehide", beforeUnload);
      void flush();
    };
  }, [flush]);

  const onChange = useCallback((elements: readonly ExcalidrawElement[], appState: AppState, files: BinaryFiles) => {
    latest.current = { elements, appState, files };
    // The editor also emits changes for transient UI state. Saving those can
    // trigger another render and another change notification.
    const fingerprint = JSON.stringify([
      elements.map((element) => [element.id, element.version, element.versionNonce, element.isDeleted]),
      Object.keys(files).sort(), appState.viewBackgroundColor, appState.gridSize,
      appState.theme, appState.exportBackground, appState.exportScale, appState.name,
    ]);
    if (fingerprint === sceneFingerprint.current) return;
    sceneFingerprint.current = fingerprint;
    const nextFrames = elements.filter((element) => element.type === "frame" && !element.isDeleted);
    setFrames((previous) => previous.length === nextFrames.length && previous.every((frame, index) => frame.id === nextFrames[index].id && frame.version === nextFrames[index].version) ? previous : nextFrames);
    if (!canSave.current) return;
    revision.current += 1;
    setStatus("Saving locally…");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 500);
  }, [flush]);

  const onLibraryChange = useCallback(async (items: LibraryItems) => {
    if (!canSave.current) return;
    try { await writeEntry("library", items); }
    catch { if (mounted.current) setStatus("Library save failed. Export your library."); }
  }, []);

  async function close() {
    await flush();
    onClose();
  }

  useEffect(() => {
    if (presenting && frames[frameIndex]) {
      api.current?.scrollToContent(frames[frameIndex], { fitToViewport: true, viewportZoomFactor: 0.85, animate: true });
    }
  }, [presenting, frameIndex, frames]);

  async function share() {
    if (!latest.current) return;
    try {
      const { elements, appState, files } = latest.current;
      setShareLink(await createSceneLink(serializeAsJSON(elements, appState, files, "local")));
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not create a link.");
    }
  }

  async function downloadFrames(format: "pdf" | "pptx") {
    if (!latest.current) return;
    setExportMenu(false);
    setExporting(true);
    setStatus("Rendering frames…");
    try {
      const { elements, appState, files } = latest.current;
      const { exportFrames } = await import("./excalidrawFrames");
      await exportFrames(format, elements, appState, files);
      setStatus("Frame export ready");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Frame export failed.");
    } finally {
      setExporting(false);
    }
  }

  return <div className="fixed inset-0 z-[100] flex flex-col bg-[#f4f3fa] text-[#232329]" aria-label="Excalidraw workspace">
    <header className="flex min-h-11 shrink-0 flex-wrap items-center gap-3 border-b border-[#d7d5e2] bg-white px-3 py-1.5 text-sm">
      <button type="button" onClick={() => void close()} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 font-semibold hover:bg-[#eeedf6]"><ArrowLeft size={16} /> Studio</button>
      <strong>Excalidraw</strong>
      <span role="status" className="text-xs text-[#626170]">{status}</span>
      <select aria-label="Editor language" value={language} onChange={(event) => {
        setLanguage(event.target.value);
        try { localStorage.setItem("drawing-studio-language", event.target.value); } catch { /* Storage may be disabled. */ }
      }} className="rounded-lg border border-[#d7d5e2] bg-white px-2 py-1 text-xs">
        {languages.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}
      </select>
      {!sharedView && <button type="button" onClick={() => void share()} className="rounded-lg px-2 py-1.5 hover:bg-[#eeedf6]">Share snapshot</button>}
      {!sharedView && <button type="button" disabled={!frames.length && !presenting} onClick={() => { setFrameIndex(0); setPresenting(!presenting); }} className="rounded-lg px-2 py-1.5 hover:bg-[#eeedf6] disabled:opacity-40">{presenting ? "Exit presentation" : "Present frames"}</button>}
      {!sharedView && <div className="relative">
        <button type="button" disabled={!frames.length || exporting} aria-expanded={exportMenu} onClick={() => setExportMenu(!exportMenu)} className="rounded-lg px-2 py-1.5 hover:bg-[#eeedf6] disabled:opacity-40">Export frames</button>
        {exportMenu && <div className="absolute left-0 top-full z-10 min-w-32 rounded-lg border bg-white p-1 shadow-lg">
          {(["pdf", "pptx"] as const).map((format) => <button key={format} type="button" onClick={() => void downloadFrames(format)} className="block w-full rounded px-3 py-2 text-left hover:bg-[#eeedf6]">{format.toUpperCase()}</button>)}
        </div>}
      </div>}
      {presenting && <div className="flex items-center gap-2">
        <button type="button" disabled={frameIndex === 0} onClick={() => setFrameIndex((n) => n - 1)} className="disabled:opacity-40">Previous</button>
        <span>{frameIndex + 1} / {frames.length}</span>
        <button type="button" disabled={frameIndex >= frames.length - 1} onClick={() => setFrameIndex((n) => n + 1)} className="disabled:opacity-40">Next</button>
      </div>}
      <button type="button" aria-expanded={guide} onClick={() => setGuide(!guide)} className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 hover:bg-[#eeedf6]"><BookOpen size={16} /> Feature guide</button>
    </header>
    {shareLink && <div className="flex flex-wrap items-center gap-2 border-b bg-white p-3 text-sm">
      <label className="min-w-0 flex-1">Read-only link for anyone with the URL
        <input readOnly value={shareLink} onFocus={(event) => event.currentTarget.select()} className="block w-full rounded border border-[#d7d5e2] px-2 py-1" />
      </label>
      <button type="button" onClick={() => { void navigator.clipboard?.writeText(shareLink).then(() => setStatus("Link copied")).catch(() => setStatus("Select the link and copy it manually.")); }} className="rounded-lg bg-[#5145a6] px-3 py-2 text-white">Copy link</button>
      <button type="button" onClick={() => setShareLink("")} className="px-2 py-2">Close</button>
    </div>}
    {guide && <aside className="max-h-[45vh] shrink-0 overflow-auto border-b border-[#d7d5e2] bg-white p-4 text-sm">
      <h2 className="mb-2 font-bold">Excalidraw feature guide</h2>
      <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
        <p><b>Draw</b> — Rectangles, diamonds, ellipses, lines, arrows, freehand, text, images, frames, links and sticky notes.</p>
        <p><b>Connect</b> — Bound, labeled, curved and elbow arrows, arrowheads, point editing and keyboard flowcharts.</p>
        <p><b>Style</b> — Colors, fills, stroke styles, roughness, opacity, corners, fonts, alignment and layers.</p>
        <p><b>Arrange</b> — Groups, locking, snapping, grid, flip, distribute, frame contents and search.</p>
        <p><b>Navigate</b> — Pan, zoom, fit, minimap, zen and view modes, laser pointer and keyboard shortcuts.</p>
        <p><b>Reuse</b> — Personal libraries, image cropping, Mermaid diagrams, spreadsheet charts and scene files.</p>
        <p><b>Export</b> — PNG, SVG, clipboard and editable .excalidraw files through the editor menu. Share a read-only snapshot using the header.</p>
        <p><b>Service features</b> — Live collaboration, cloud sharing, AI and team workspaces need connected services and are not enabled here.</p>
      </div>
      <a className="mt-2 inline-block text-[#5145a6] underline" href="https://docs.excalidraw.com/" target="_blank" rel="noreferrer">Official documentation</a>
    </aside>}
    <div className="relative min-h-0 flex-1">
      {ready ? <Excalidraw initialData={initialData} onChange={onChange} onLibraryChange={onLibraryChange} excalidrawAPI={captureApi} langCode={language} viewModeEnabled={sharedView || presenting ? true : undefined} handleKeyboardGlobally={true} /> : <div className="grid h-full place-items-center">Restoring workspace…</div>}
    </div>
  </div>;
}
