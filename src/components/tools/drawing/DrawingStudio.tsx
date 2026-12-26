import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from "react";
import type { LucideIcon } from "lucide-react";
import {
  AlignCenter, AlignLeft, AlignRight, AlertTriangle, ArrowUpRight, Blend, Bold, BringToFront, Brush, Check, ChevronDown, ChevronUp,
  Circle, Clapperboard, Clipboard, ClipboardPaste, Copy, Crop, Diamond, Download, Droplets, Eraser, Eye, EyeOff, FilePlus,
  FlipHorizontal, FlipVertical, Focus, FolderOpen, Frame, Grid3x3, Hand, HelpCircle, Italic, Lasso, Layers, Layers2,
  LayoutGrid, Loader2, Lock, Maximize2, Menu, MessageCircle, MessageSquare, Minus, MousePointer2, PaintBucket, Palette,
  PanelLeft, PanelRight, Pencil, PenTool, Pipette, Plus, RectangleHorizontal, Redo2, RotateCw, Save, Scissors, SendToBack,
  Shapes, Shuffle, Smile, Sparkles, Spline, Square, SquareDashed, StickyNote, Sun, Trash2, Type, Undo2, Unlock, Wand2, CornerDownRight,
  X, ZoomIn, ZoomOut,
} from "lucide-react";
import { BLEND_MODES, FONT_FAMILIES, defaultMotion, defaultObject, defaultPhotoAdjust } from "./types";
import type { BezierNode, BlendMode, Box, Keyframe, Mode, MotionState, ObjectType, PaintLayer, PhotoAdjust, StudioDoc, ToolId, VecObject } from "./types";
import { History } from "./history";
import { BRUSH_PRESETS, ERASER_PRESET, StrokeEngine, blurAt, symmetryPoints } from "./brush";
import type { SymmetryMode } from "./brush";
import { anchorFromPoint, anchorPoint, boundsOf, centerOf, connectorHead, drawObject, fontString, hitTopObject, nodesFromPoints, objectsToSvg, resolveConnector, resolveEndpoints, selectionBounds, simplifyPoints, wrapText } from "./vector";
import { connectorLabelBox, encodeBends } from "./connectors";
import type { Point } from "./connectors";
import { alignToGuides } from "./guides";
import type { AlignmentGuides } from "./guides";
import type { Arrowhead, ConnectorRoute } from "./types";
import { FILTER_PRESETS, bakePhoto, isPhotoDefault } from "./photo";
import { drawPixelBlock, drawPixelEllipse, drawPixelRect, floodFill, gifFromCanvases, linePoints, makeSpriteSheet } from "./pixels";
import { composeDocument, drawLabelForTarget, drawRasterContent, drawVectorContent, sampleAnim } from "./compose";
import { createSavedProject, loadAutosave, readProjectJson, saveAutosave, savedProjectToJson } from "./storage";
import type { SavedProject } from "./storage";
import { clamp, clampBox, cloneCanvas, ctx2d, downloadBlob, fmtBytes, hexToRgb, hslToHex, isHexColor, isTypingTarget, loadImageFromBlob, loadImageFromUrl, makeCanvas, normalizeBox, normalizeHex, pointInPath, rgbToHex, rgbToHsl, uid } from "./util";
import { extractPalette } from "../palette";
import { Section, IconButton, LayerThumb, SliderRow, StudioSelect, chipBtn, miniLabel, smallInput } from "./studioUi";
import { PixelTimeline, MotionTimeline } from "./StudioTimelines";
import type { TrackTarget } from "./StudioTimelines";
import { CommandPalette, ExportDialog, Modal, NewDocDialog, ResizeDialog, ShortcutsDialog } from "./StudioDialogs";
import type { ExportSettings, PaletteCommand } from "./StudioDialogs";
import { comicPanels, makeSampleArtwork, whiteboardTemplate } from "./templates";
import { BoardTools } from "./BoardTools";
import type { BoardPanel } from "./BoardTools";
import { boardBounds, readBoardLink } from "./boardWorkspace";
import type { BoardSnapshot } from "./boardWorkspace";
import { imageToBoardData } from "./boardImages";
import { flowchartObjects } from "./boardDiagrams";
import "./drawingStudio.css";

const ACCENT = "#ff8a4c";
const GRID = 24;
const BOARD_BG = "#10141c";
const BOARD_INK = "#e5e7eb";
const DEFAULT_PALETTE = [
  "#111827", "#374151", "#6b7280", "#9ca3af", "#d1d5db", "#ffffff", "#ef4444", "#f97316", "#ff8a4c", "#facc15",
  "#84cc16", "#22c55e", "#14b8a6", "#06b6d4", "#3b82f6", "#6366f1", "#8b5cf6", "#d946ef", "#ec4899", "#78350f",
  "#fca5a5", "#fde68a", "#bbf7d0", "#bfdbfe",
];
const STICKY_COLORS = ["#ffe08a", "#bfdbfe", "#bbf7d0", "#fecaca", "#e9d5ff", "#fed7aa"];
const SHAPE_KINDS: { id: ShapeKind; label: string }[] = [
  { id: "rect", label: "Rectangle" }, { id: "roundRect", label: "Rounded" }, { id: "ellipse", label: "Ellipse" },
  { id: "line", label: "Line" }, { id: "arrow", label: "Arrow" }, { id: "triangle", label: "Triangle" },
  { id: "diamond", label: "Diamond" }, { id: "star", label: "Star" },
];
type ShapeKind = "rect" | "roundRect" | "ellipse" | "line" | "arrow" | "triangle" | "diamond" | "star";

interface ToolDefItem { id: ToolId; label: string; icon: LucideIcon; key: string }
const MODE_TOOLS: Record<Mode, ToolDefItem[]> = {
  paint: [
    { id: "select", label: "Move / Select", icon: MousePointer2, key: "v" },
    { id: "hand", label: "Hand (pan)", icon: Hand, key: "h" },
    { id: "brush", label: "Brush", icon: Brush, key: "b" },
    { id: "eraser", label: "Eraser", icon: Eraser, key: "e" },
    { id: "blur", label: "Blur", icon: Droplets, key: "k" },
    { id: "fill", label: "Paint bucket", icon: PaintBucket, key: "g" },
    { id: "gradient", label: "Gradient", icon: Blend, key: "n" },
    { id: "eyedropper", label: "Eyedropper", icon: Pipette, key: "i" },
    { id: "shape", label: "Shape", icon: Shapes, key: "r" },
    { id: "text", label: "Text", icon: Type, key: "t" },
    { id: "lasso", label: "Lasso select", icon: Lasso, key: "l" },
    { id: "marquee", label: "Rectangle select", icon: SquareDashed, key: "m" },
  ],
  photo: [
    { id: "crop", label: "Crop", icon: Crop, key: "c" },
    { id: "hand", label: "Hand (pan)", icon: Hand, key: "h" },
  ],
  vector: [
    { id: "select", label: "Move / Select", icon: MousePointer2, key: "v" },
    { id: "hand", label: "Hand (pan)", icon: Hand, key: "h" },
    { id: "pen", label: "Pen (Bezier)", icon: PenTool, key: "p" },
    { id: "shape", label: "Shape", icon: Shapes, key: "r" },
    { id: "text", label: "Text", icon: Type, key: "t" },
  ],
  whiteboard: [
    { id: "select", label: "Select", icon: MousePointer2, key: "v" },
    { id: "hand", label: "Hand (pan)", icon: Hand, key: "h" },
    { id: "rect", label: "Rectangle", icon: RectangleHorizontal, key: "r" },
    { id: "diamond", label: "Diamond", icon: Diamond, key: "d" },
    { id: "ellipse", label: "Ellipse", icon: Circle, key: "o" },
    { id: "arrow", label: "Arrow", icon: ArrowUpRight, key: "a" },
    { id: "curved-arrow", label: "Curved arrow", icon: Spline, key: "c" },
    { id: "elbow-arrow", label: "Elbow arrow", icon: CornerDownRight, key: "g" },
    { id: "line", label: "Line", icon: Minus, key: "l" },
    { id: "pen", label: "Draw", icon: Pencil, key: "p" },
    { id: "text", label: "Text", icon: Type, key: "t" },
    { id: "sticky", label: "Sticky note", icon: StickyNote, key: "s" },
    { id: "frame", label: "Frame / section", icon: Frame, key: "f" },
    { id: "laser", label: "Laser pointer", icon: Sparkles, key: "j" },
    { id: "eraser", label: "Erase object", icon: Eraser, key: "e" },
  ],
  comic: [
    { id: "select", label: "Move / Select", icon: MousePointer2, key: "v" },
    { id: "hand", label: "Hand (pan)", icon: Hand, key: "h" },
    { id: "panel", label: "Panel", icon: RectangleHorizontal, key: "r" },
    { id: "bubble", label: "Speech bubble", icon: MessageCircle, key: "b" },
    { id: "thought", label: "Thought bubble", icon: Smile, key: "o" },
    { id: "caption", label: "Caption box", icon: Type, key: "c" },
    { id: "shape", label: "Shape", icon: Shapes, key: "q" },
    { id: "pen", label: "Lettering pen", icon: PenTool, key: "p" },
  ],
  pixel: [
    { id: "hand", label: "Hand (pan)", icon: Hand, key: "h" },
    { id: "pencil", label: "Pencil", icon: Pencil, key: "b" },
    { id: "pixel-eraser", label: "Pixel eraser", icon: Eraser, key: "e" },
    { id: "pixel-fill", label: "Bucket fill", icon: PaintBucket, key: "g" },
    { id: "picker", label: "Pick color", icon: Pipette, key: "i" },
    { id: "pixel-line", label: "Pixel line", icon: Minus, key: "l" },
    { id: "pixel-rect", label: "Pixel rectangle", icon: Square, key: "u" },
    { id: "pixel-ellipse", label: "Pixel ellipse", icon: Circle, key: "j" },
  ],
  motion: [
    { id: "select", label: "Move / Select", icon: MousePointer2, key: "v" },
    { id: "hand", label: "Hand (pan)", icon: Hand, key: "h" },
  ],
};
const TOOL_KEYS: Record<Mode, Record<string, ToolId>> = Object.fromEntries(
  (Object.keys(MODE_TOOLS) as Mode[]).map((m) => [m, Object.fromEntries(MODE_TOOLS[m].map((item) => [item.key, item.id]))]),
) as Record<Mode, Record<string, ToolId>>;
const DEFAULT_TOOL: Record<Mode, ToolId> = {
  paint: "brush", photo: "crop", vector: "select", whiteboard: "select", pixel: "pencil", comic: "select", motion: "select",
};
const MODES: { id: Mode; label: string; icon: LucideIcon }[] = [
  { id: "paint", label: "Paint", icon: Brush },
  { id: "photo", label: "Photo", icon: Sun },
  { id: "vector", label: "Vector", icon: PenTool },
  { id: "whiteboard", label: "Board", icon: StickyNote },
  { id: "pixel", label: "Pixel", icon: LayoutGrid },
  { id: "comic", label: "Comics", icon: MessageSquare },
  { id: "motion", label: "Motion", icon: Clapperboard },
];
const PHOTO_SLIDERS: { key: keyof PhotoAdjust; label: string; min: number; max: number; step?: number }[] = [
  { key: "exposure", label: "Exposure", min: -100, max: 100 },
  { key: "brightness", label: "Brightness", min: -100, max: 100 },
  { key: "contrast", label: "Contrast", min: -100, max: 100 },
  { key: "saturation", label: "Saturation", min: -100, max: 100 },
  { key: "hue", label: "Hue", min: -180, max: 180 },
  { key: "temperature", label: "Temperature", min: -100, max: 100 },
  { key: "tint", label: "Tint", min: -100, max: 100 },
  { key: "blur", label: "Blur", min: 0, max: 20, step: 0.5 },
  { key: "vignette", label: "Vignette", min: 0, max: 100 },
  { key: "grain", label: "Grain", min: 0, max: 100 },
  { key: "invert", label: "Invert", min: 0, max: 100 },
];

type ModalId = "export" | "new" | "resize" | "shortcuts" | "commands" | null;
interface ToastItem { id: number; text: string; kind: "info" | "error" | "success" }
interface PenPoint { x: number; y: number; inX: number; inY: number; outX: number; outY: number }
interface RasterSelection { path: Path2D; bounds: Box }
interface TextEditState { id: string; value: string; before: string; isNew: boolean; fixedBox: boolean }
interface Snapshot {
  width: number; height: number; bg: string;
  layers: { id: string; name: string; visible: boolean; locked: boolean; opacity: number; blend: BlendMode; canvas: HTMLCanvasElement }[];
  activeLayerId: string; objects: string; frames: HTMLCanvasElement[]; activeFrame: number; motion: string; photo: string;
}
interface DragState {
  kind: string;
  startSx?: number; startSy?: number; viewX?: number; viewY?: number;
  engine?: StrokeEngine; layerId?: string; before?: HTMLCanvasElement; bbox?: Box | null;
  sx?: number; sy?: number; ex?: number; ey?: number; shift?: boolean;
  beforeObjects?: string; handle?: string; startBox?: Box; startBoxes?: Record<string, Box>;
  startPos?: Record<string, { x: number; y: number }>; startPointerAngle?: number; startRotation?: number;
  startIds?: string[]; startBoxObj?: Box;
  pathPoints?: { x: number; y: number }[];
  float?: { canvas: HTMLCanvasElement; x: number; y: number }; selBounds?: Box; dx?: number; dy?: number; moved?: boolean;
  startAnchor?: { id?: string; x: number; y: number }; snapId?: string | null; startNorm?: { x: number; y: number };
  nodeIndex?: number; frameIndex?: number; lastPx?: number; lastPy?: number; erase?: boolean;
  shapeTool?: string; objType?: ObjectType; isPanel?: boolean; snap?: boolean;
  pinchCenter?: { x: number; y: number }; pinchDist?: number; pinchZoom?: number; pinchX?: number; pinchY?: number;
  connectorType?: "line" | "arrow";
  connectorRoute?: ConnectorRoute;
  connectorIndex?: number;
  connectorPoints?: Point[];
  elbowSegment?: { a: Point; b: Point };
  connectorId?: string;
  startLines?: Record<string, VecObject>;
}
interface LineDraft {
  type: "line" | "arrow";
  points: Point[];
  cursor: Point;
  startId?: string;
  startNorm?: Point;
  endId?: string;
  endNorm?: Point;
  style?: Partial<Pick<VecObject, "stroke" | "strokeWidth" | "lineStyle" | "dashed" | "endHead" | "route">>;
}

function isLightHex(hex: string): boolean {
  if (!hex || !isHexColor(hex)) return true;
  const { r, g, b } = hexToRgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b > 150;
}

function makeLayer(name: string, width: number, height: number): PaintLayer {
  return { id: uid("layer"), name, visible: true, locked: false, opacity: 1, blend: "source-over", canvas: makeCanvas(width, height) };
}
function createDoc(width: number, height: number, bg: string): StudioDoc {
  const layer = makeLayer("Layer 1", width, height);
  return { width, height, bg, layers: [layer], activeLayerId: layer.id, objects: [], pixelFrames: [makeCanvas(width, height)], activeFrame: 0 };
}
function unionBox(a: Box | null | undefined, b: Box): Box {
  if (!a) return { ...b };
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
}
function constrainPoint(kind: ShapeKind, sx: number, sy: number, ex: number, ey: number, shift: boolean): { ex: number; ey: number } {
  if (!shift) return { ex, ey };
  const dx = ex - sx;
  const dy = ey - sy;
  if (kind === "line" || kind === "arrow") {
    const ang = Math.atan2(dy, dx);
    const step = Math.PI / 4;
    const snapped = Math.round(ang / step) * step;
    const len = Math.hypot(dx, dy);
    return { ex: sx + Math.cos(snapped) * len, ey: sy + Math.sin(snapped) * len };
  }
  const size = Math.max(Math.abs(dx), Math.abs(dy));
  return { ex: sx + (dx < 0 ? -size : size), ey: sy + (dy < 0 ? -size : size) };
}
function niceStep(zoom: number, targetPx = 70): number {
  const steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000];
  for (const s of steps) if (s * zoom >= targetPx) return s;
  return 10000;
}
function pointerPressure(e: { pointerType?: string; pressure?: number }): number {
  if (e.pointerType !== "pen") return 1;
  const p = e.pressure ?? 0;
  return p > 0 ? p : 0.5;
}
let checkerTile: HTMLCanvasElement | null = null;
function getCheckerTile(): HTMLCanvasElement {
  if (checkerTile) return checkerTile;
  const tile = makeCanvas(24, 24);
  const ctx = ctx2d(tile);
  ctx.fillStyle = "#f1f3f6";
  ctx.fillRect(0, 0, 24, 24);
  ctx.fillStyle = "#d7dce3";
  ctx.fillRect(0, 0, 12, 12);
  ctx.fillRect(12, 12, 12, 12);
  checkerTile = tile;
  return tile;
}
const HANDLES: { id: string; fx: number; fy: number }[] = [
  { id: "nw", fx: 0, fy: 0 }, { id: "n", fx: 0.5, fy: 0 }, { id: "ne", fx: 1, fy: 0 }, { id: "e", fx: 1, fy: 0.5 },
  { id: "se", fx: 1, fy: 1 }, { id: "s", fx: 0.5, fy: 1 }, { id: "sw", fx: 0, fy: 1 }, { id: "w", fx: 0, fy: 0.5 },
];

export function DrawingStudio() {
  const rootRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const focusExitRef = useRef<HTMLButtonElement>(null);
  const wasFocusModeRef = useRef(false);
  const topRulerRef = useRef<HTMLCanvasElement>(null);
  const leftRulerRef = useRef<HTMLCanvasElement>(null);
  const coordRef = useRef<HTMLSpanElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const boardImageInputRef = useRef<HTMLInputElement>(null);
  const laserRef = useRef<{ x: number; y: number; time: number }[]>([]);
  const projectInputRef = useRef<HTMLInputElement>(null);
  const docRef = useRef<StudioDoc | null>(null);
  if (!docRef.current) docRef.current = createDoc(1280, 800, "#ffffff");
  const doc = docRef.current;

  const viewRef = useRef({ zoom: 1, x: 0, y: 0 });
  const viewInitRef = useRef(false);
  const historyRef = useRef(new History());
  const dragRef = useRef<DragState | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const touchPendingRef = useRef<ReactPointerEvent<HTMLCanvasElement> | null>(null);
  const touchPinchRef = useRef(false);
  const nonTouchPointerRef = useRef<number | null>(null);
  const cancelExportRef = useRef(false);
  const spaceRef = useRef(false);
  const penRef = useRef<{ points: PenPoint[] } | null>(null);
  const lineDraftRef = useRef<LineDraft | null>(null);
  const guidesRef = useRef<AlignmentGuides>({});
  const selectionRef = useRef<RasterSelection | null>(null);
  const clipboardRef = useRef<{ canvas: HTMLCanvasElement; x: number; y: number } | null>(null);
  const objectClipboardRef = useRef<string | null>(null);
  const styleClipboardRef = useRef<Partial<VecObject> | null>(null);
  const textEditRef = useRef<TextEditState | null>(null);
  const coalesceRef = useRef<{ key: string; time: number; box: { before: string; after: string } } | null>(null);
  const layerCoalesceRef = useRef<{ key: string; time: number; box: { undo: Partial<PaintLayer>; redo: Partial<PaintLayer> }; id: string } | null>(null);
  const rafRef = useRef(0);
  const renderRef = useRef<() => void>(() => {});
  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  const wheelRef = useRef<(e: WheelEvent) => void>(() => {});
  const savedTimerRef = useRef<number | null>(null);
  const savingRef = useRef(false);
  const pendingSaveRef = useRef(false);
  const toastIdRef = useRef(0);
  const playTimeRef = useRef(0);
  const playFrameRef = useRef(0);
  const motionRef = useRef<MotionState>(defaultMotion());
  const photoRef = useRef<PhotoAdjust>(defaultPhotoAdjust());
  const modeRef = useRef<Mode>("paint");
  const toolRef = useRef<ToolId>("brush");
  const selectedIdsRef = useRef<string[]>([]);
  const boardPrevRef = useRef<{ bg: string; fg: string; shapeFill: "fill" | "stroke" } | null>(null);

  const [mode, setMode] = useState<Mode>("paint");
  const [tool, setTool] = useState<ToolId>("brush");
  const [fg, setFg] = useState("#1f2937");
  const [bgColor, setBgColor] = useState("#ffffff");
  const [recent, setRecent] = useState<string[]>(["#ff8a4c", "#f97316", "#3b82f6", "#22c55e", "#ef4444", "#facc15"]);
  const [hexInput, setHexInput] = useState("#1f2937");
  const [brushId, setBrushId] = useState("pen");
  const [brushSize, setBrushSize] = useState(18);
  const [brushOpacity, setBrushOpacity] = useState(1);
  const [symmetry, setSymmetry] = useState<SymmetryMode>("off");
  const [pressureOn, setPressureOn] = useState(true);
  const [shapeKind, setShapeKind] = useState<ShapeKind>("rect");
  const [shapeFill, setShapeFill] = useState<"fill" | "stroke">("fill");
  const [shapeRadius, setShapeRadius] = useState(12);
  const [shapeStrokeWidth, setShapeStrokeWidth] = useState(4);
  const [tolerance, setTolerance] = useState(24);
  const [gradientType, setGradientType] = useState<"linear" | "radial">("linear");
  const [pixelMirror, setPixelMirror] = useState<SymmetryMode>("off");
  const [pixelSize, setPixelSize] = useState(1);
  const [stickyColor, setStickyColor] = useState("#ffe08a");
  const [showGrid, setShowGrid] = useState(false);
  const [showRulers, setShowRulers] = useState(true);
  const [snap, setSnap] = useState(true);
  const [toolLocked, setToolLocked] = useState(false);
  const [hasCopiedStyle, setHasCopiedStyle] = useState(false);
  const [showRaster, setShowRaster] = useState(true);
  const [showLeft, setShowLeft] = useState(true);
  const [showRight, setShowRight] = useState(() => window.innerWidth > 860);
  const [focusMode, setFocusMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const hoverRef = useRef<string | null>(null);
  const [hasSelection, setHasSelection] = useState(false);
  const [tick, setTick] = useState(0);
  const [histTick, setHistTick] = useState(0);
  const [zoomPct, setZoomPct] = useState(100);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [penCount, setPenCount] = useState(0);
  const [modal, setModal] = useState<ModalId>(null);
  const [boardPanel, setBoardPanel] = useState<BoardPanel>(null);
  const [incomingBoard, setIncomingBoard] = useState<BoardSnapshot | null>(null);
  const [presentFrame, setPresentFrame] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [photo, setPhoto] = useState<PhotoAdjust>(defaultPhotoAdjust());
  const [cropRect, setCropRect] = useState<Box | null>(null);
  const [textEdit, setTextEdit] = useState<TextEditState | null>(null);
  const [onion, setOnion] = useState(false);
  const [pixelPlaying, setPixelPlaying] = useState(false);
  const [pixelFps, setPixelFps] = useState(8);
  const [paletteColors, setPaletteColors] = useState<string[]>(DEFAULT_PALETTE);
  const [motion, setMotion] = useState<MotionState>(defaultMotion());
  const [playTime, setPlayTime] = useState(0);
  const [motionPlaying, setMotionPlaying] = useState(false);
  const [trackId, setTrackId] = useState("");
  const [kfDraft, setKfDraft] = useState({ x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 });
  const [autosave, setAutosave] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [restoring, setRestoring] = useState(true);
  const [exportProgress, setExportProgress] = useState<number | null>(null);

  motionRef.current = motion;
  photoRef.current = photo;
  modeRef.current = mode;
  toolRef.current = tool;
  selectedIdsRef.current = selectedIds;

  const bump = useCallback(() => setTick((t) => t + 1), []);
  const scheduleRender = useCallback(() => {
    if (rafRef.current) return;
    if (typeof document !== "undefined" && document.hidden) {
      renderRef.current();
      return;
    }
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = 0;
      renderRef.current();
    });
  }, []);

  useEffect(() => {
    setHexInput(fg);
  }, [fg]);

  // Display-only toggles change what the canvas draws. Redraw after they change.
  useEffect(() => {
    scheduleRender();
  }, [onion, showGrid, showRulers, symmetry, tool, focusMode, showLeft, showRight, presentFrame, scheduleRender]);

  useEffect(() => {
    if (!presentFrame) return;
    const raf = requestAnimationFrame(() => {
      const frame = docRef.current!.objects.find((o) => o.id === presentFrame);
      if (frame) focusBoardBox(frame);
    });
    return () => cancelAnimationFrame(raf);
  }, [presentFrame]);

  useEffect(() => {
    window.addEventListener("studio-board-image-ready", scheduleRender);
    return () => window.removeEventListener("studio-board-image-ready", scheduleRender);
  }, [scheduleRender]);

  useEffect(() => {
    if (restoring || !window.location.hash.startsWith("#studio-board=")) return;
    const hash = window.location.hash;
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    void readBoardLink(hash).then((board) => {
      setIncomingBoard(board);
      if (modeRef.current !== "whiteboard") switchMode("whiteboard");
      setBoardPanel("incoming");
    }).catch(() => toast("This board link could not be opened.", "error"));
  }, [restoring]);

  useEffect(() => {
    if (lineDraftRef.current && tool !== lineDraftRef.current.type) {
      lineDraftRef.current = null;
      bump();
      scheduleRender();
    }
  }, [tool, bump, scheduleRender]);

  useEffect(() => {
    if (focusMode) focusExitRef.current?.focus({ preventScroll: true });
    else if (wasFocusModeRef.current) canvasRef.current?.focus({ preventScroll: true });
    wasFocusModeRef.current = focusMode;
  }, [focusMode]);

  function toast(text: string, kind: ToastItem["kind"] = "info") {
    const id = ++toastIdRef.current;
    setToasts((prev) => [...prev.slice(-3), { id, text, kind }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3200);
  }

  async function performAutosave() {
    if (savingRef.current) {
      pendingSaveRef.current = true;
      return;
    }
    savingRef.current = true;
    setAutosave("saving");
    try {
      const project = await createSavedProject(docRef.current!, motionRef.current, photoRef.current, modeRef.current);
      await saveAutosave(project);
      setAutosave("saved");
    } catch {
      setAutosave("error");
    }
    savingRef.current = false;
    if (pendingSaveRef.current) {
      pendingSaveRef.current = false;
      void performAutosave();
    }
  }

  function markDirty() {
    if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current);
    savedTimerRef.current = window.setTimeout(() => {
      savedTimerRef.current = null;
      void performAutosave();
    }, 1600);
  }

  function fitView() {
    const wrap = wrapRef.current;
    const d = docRef.current!;
    if (!wrap) return;
    const cw = wrap.clientWidth;
    const ch = wrap.clientHeight;
    if (cw < 10 || ch < 10) return;
    const box = modeRef.current === "whiteboard" && d.objects.length ? boardBounds(d.objects) : { x: 0, y: 0, w: d.width, h: d.height };
    const pad = 72;
    const z = clamp(Math.min((cw - pad * 2) / box.w, (ch - pad * 2) / box.h), 0.02, 8);
    viewRef.current.zoom = z;
    viewRef.current.x = (cw - box.w * z) / 2 - box.x * z;
    viewRef.current.y = (ch - box.h * z) / 2 - box.y * z;
    viewInitRef.current = true;
    setZoomPct(Math.round(z * 100));
    scheduleRender();
  }

  function focusBoardBox(box: Box) {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const zoom = clamp(Math.min((wrap.clientWidth - 100) / Math.max(1, box.w), (wrap.clientHeight - 100) / Math.max(1, box.h)), 0.02, 8);
    viewRef.current = { zoom, x: (wrap.clientWidth - box.w * zoom) / 2 - box.x * zoom, y: (wrap.clientHeight - box.h * zoom) / 2 - box.y * zoom };
    setZoomPct(Math.round(zoom * 100));
    scheduleRender();
  }

  function focusBoardObject(id: string) {
    const d = docRef.current!;
    const obj = d.objects.find((o) => o.id === id);
    if (!obj) return;
    setSelectedIds([id]);
    const b = boundsOf(obj, d.objects);
    focusBoardBox({ x: b.x - 60, y: b.y - 60, w: Math.max(120, b.w + 120), h: Math.max(120, b.h + 120) });
    bump();
  }

  function insertBoardObjects(items: VecObject[]) {
    const d = docRef.current!;
    if (!items.length) return;
    const copies = cloneBoardObjects(items, items);
    const box = boardBounds(copies);
    const v = viewRef.current;
    const wrap = wrapRef.current;
    const dx = ((wrap?.clientWidth ?? 600) / 2 - v.x) / v.zoom - box.x - box.w / 2;
    const dy = ((wrap?.clientHeight ?? 400) / 2 - v.y) / v.zoom - box.y - box.h / 2;
    for (const obj of copies) {
      obj.x += dx; obj.y += dy;
      if (obj.elbowFixed) for (const p of [obj.elbowFixed.a, obj.elbowFixed.b]) { p.x += dx; p.y += dy; }
    }
    mutateObjects("Insert board objects", (objects) => objects.push(...copies));
    setSelectedIds(copies.map((o) => o.id));
    setTool("select");
    scheduleRender();
  }

  async function insertBoardImage(file: File) {
    try {
      const image = await imageToBoardData(file);
      const v = viewRef.current, wrap = wrapRef.current;
      const scale = Math.min(1, 480 / Math.max(image.width, image.height));
      const w = image.width * scale, h = image.height * scale;
      const obj = defaultObject("image", { id: uid("obj"), name: file.name, imageData: image.data, x: ((wrap?.clientWidth ?? 600) / 2 - v.x) / v.zoom - w / 2, y: ((wrap?.clientHeight ?? 400) / 2 - v.y) / v.zoom - h / 2, w, h, fill: "none", stroke: "none", strokeWidth: 0 });
      mutateObjects("Add image", (objects) => objects.push(obj));
      setSelectedIds([obj.id]); setTool("select"); scheduleRender();
    } catch { toast("This image could not be opened.", "error"); }
  }

  function presentBoardFrame(id?: string) {
    const frames = docRef.current!.objects.filter((o) => o.type === "frame" && o.visible !== false);
    const frame = id ? frames.find((o) => o.id === id) : frames[0];
    if (!frame) { toast("Add a frame to present.", "error"); return; }
    setPresentFrame(frame.id);
    setSelectedIds([]);
    focusBoardBox(frame);
  }

  function stepBoardFrame(delta: number) {
    const frames = docRef.current!.objects.filter((o) => o.type === "frame" && o.visible !== false);
    const index = frames.findIndex((o) => o.id === presentFrame);
    const next = frames[index + delta];
    if (next) presentBoardFrame(next.id);
  }

  function boardFlowchartStep(key: string, create: boolean): boolean {
    const d = docRef.current!;
    const current = d.objects.find((o) => selectedIdsRef.current.includes(o.id) && !["line", "arrow", "path", "frame"].includes(o.type));
    if (!current) return false;
    const direction = key === "ArrowRight" ? [1, 0] : key === "ArrowLeft" ? [-1, 0] : key === "ArrowDown" ? [0, 1] : [0, -1];
    if (create) {
      const next = { ...structuredClone(current), id: uid("obj"), groupId: undefined, text: "", name: undefined, locked: false,
        x: current.x + direction[0] * (current.w + 100), y: current.y + direction[1] * (current.h + 100) };
      const arrow = defaultObject("arrow", { id: uid("obj"), x: current.x + current.w / 2, y: current.y + current.h / 2,
        w: next.x - current.x, h: next.y - current.y, startId: current.id, endId: next.id, stroke: current.stroke === "none" ? fg : current.stroke });
      mutateObjects("Add flowchart node", (objects) => objects.push(next, arrow));
      setSelectedIds([next.id]); scheduleRender();
      return true;
    }
    const neighbors = d.objects.filter((o) => o.type === "arrow" || o.type === "line").flatMap((o) =>
      o.startId === current.id && o.endId ? [o.endId] : o.endId === current.id && o.startId ? [o.startId] : []);
    const next = d.objects.filter((o) => neighbors.includes(o.id)).map((o) => {
      const dx = o.x + o.w / 2 - current.x - current.w / 2, dy = o.y + o.h / 2 - current.y - current.h / 2;
      return { obj: o, score: dx * direction[0] + dy * direction[1], side: Math.abs(dx * direction[1] - dy * direction[0]) };
    }).filter((n) => n.score > 0).sort((a, b) => a.side - b.side || a.score - b.score)[0];
    if (!next) return false;
    focusBoardObject(next.obj.id);
    return true;
  }

  function setZoomAt(nextZoom: number, sx: number, sy: number) {
    const v = viewRef.current;
    const z = clamp(nextZoom, 0.02, 32);
    const px = (sx - v.x) / v.zoom;
    const py = (sy - v.y) / v.zoom;
    v.zoom = z;
    v.x = sx - px * z;
    v.y = sy - py * z;
    setZoomPct(Math.round(z * 100));
    scheduleRender();
  }

  function zoomStep(factor: number) {
    const wrap = wrapRef.current;
    if (!wrap) return;
    setZoomAt(viewRef.current.zoom * factor, wrap.clientWidth / 2, wrap.clientHeight / 2);
  }

  function zoomTo(z: number) {
    const wrap = wrapRef.current;
    if (!wrap) return;
    setZoomAt(z, wrap.clientWidth / 2, wrap.clientHeight / 2);
  }

  function handleWheel(e: WheelEvent) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    e.preventDefault();
    const v = viewRef.current;
    if (e.shiftKey || e.altKey) {
      // Shift + wheel pans horizontally, Alt + wheel pans vertically.
      if (e.shiftKey) v.x -= e.deltaX || e.deltaY;
      if (e.altKey) v.y -= e.deltaY;
      scheduleRender();
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const factor = Math.exp(-e.deltaY * 0.0015);
    setZoomAt(v.zoom * factor, e.clientX - rect.left, e.clientY - rect.top);
  }

  function afterHistory() {
    const d = docRef.current!;
    setSelectedIds((prev) => prev.filter((id) => d.objects.some((o) => o.id === id)));
    bump();
    scheduleRender();
    setHistTick((t) => t + 1);
    markDirty();
  }

  function captureSnapshot(): Snapshot {
    const d = docRef.current!;
    return {
      width: d.width, height: d.height, bg: d.bg,
      layers: d.layers.map((l) => ({ id: l.id, name: l.name, visible: l.visible, locked: l.locked, opacity: l.opacity, blend: l.blend, canvas: cloneCanvas(l.canvas) })),
      activeLayerId: d.activeLayerId,
      objects: JSON.stringify(d.objects),
      frames: d.pixelFrames.map((f) => cloneCanvas(f)),
      activeFrame: d.activeFrame,
      motion: JSON.stringify(motionRef.current),
      photo: JSON.stringify(photoRef.current),
    };
  }

  function restoreSnapshot(snap: Snapshot) {
    const d = docRef.current!;
    d.width = snap.width;
    d.height = snap.height;
    d.bg = snap.bg;
    d.layers = snap.layers.map((l) => ({ id: l.id, name: l.name, visible: l.visible, locked: l.locked, opacity: l.opacity, blend: l.blend, canvas: cloneCanvas(l.canvas) }));
    d.activeLayerId = snap.activeLayerId;
    d.objects = JSON.parse(snap.objects) as VecObject[];
    d.pixelFrames = snap.frames.map((f) => cloneCanvas(f));
    d.activeFrame = clamp(snap.activeFrame, 0, d.pixelFrames.length - 1);
    motionRef.current = JSON.parse(snap.motion) as MotionState;
    photoRef.current = JSON.parse(snap.photo) as PhotoAdjust;
    setMotion(motionRef.current);
    setPhoto(photoRef.current);
    selectionRef.current = null;
    setHasSelection(false);
    dragRef.current = null;
    setSelectedIds([]);
    updateTextEdit(null);
    setCropRect(null);
    penRef.current = null;
    setPenCount(0);
    afterHistory();
  }

  function runWithSnapshot(label: string, mutate: () => void) {
    const before = captureSnapshot();
    mutate();
    const after = captureSnapshot();
    historyRef.current.push({ label, undo: () => restoreSnapshot(before), redo: () => restoreSnapshot(after) });
    coalesceRef.current = null;
    layerCoalesceRef.current = null;
    setHistTick((t) => t + 1);
    afterHistory();
  }

  function pushLayerPatch(label: string, layerId: string, beforeCanvas: HTMLCanvasElement, bbox: Box | null) {
    if (!bbox) return;
    const d = docRef.current!;
    const x = clamp(Math.floor(bbox.x), 0, d.width - 1);
    const y = clamp(Math.floor(bbox.y), 0, d.height - 1);
    const x2 = clamp(Math.ceil(bbox.x + bbox.w), 1, d.width);
    const y2 = clamp(Math.ceil(bbox.y + bbox.h), 1, d.height);
    const w = x2 - x;
    const h = y2 - y;
    if (w < 1 || h < 1) return;
    const layer = d.layers.find((l) => l.id === layerId);
    if (!layer || layer.canvas.width !== beforeCanvas.width || layer.canvas.height !== beforeCanvas.height) return;
    let before: ImageData;
    let after: ImageData;
    try {
      before = ctx2d(beforeCanvas).getImageData(x, y, w, h);
      after = ctx2d(layer.canvas).getImageData(x, y, w, h);
    } catch {
      return;
    }
    const undo = () => {
      const cur = docRef.current!.layers.find((l) => l.id === layerId);
      if (cur) { try { ctx2d(cur.canvas).putImageData(before, x, y); } catch { /* size changed */ } }
      afterHistory();
    };
    const redo = () => {
      const cur = docRef.current!.layers.find((l) => l.id === layerId);
      if (cur) { try { ctx2d(cur.canvas).putImageData(after, x, y); } catch { /* size changed */ } }
      afterHistory();
    };
    historyRef.current.push({ label, undo, redo });
    coalesceRef.current = null;
    layerCoalesceRef.current = null;
    setHistTick((t) => t + 1);
    markDirty();
  }

  function pushFramePatch(label: string, frameIndex: number, beforeCanvas: HTMLCanvasElement, bbox: Box | null) {
    if (!bbox) return;
    const d = docRef.current!;
    const x = clamp(Math.floor(bbox.x), 0, d.width - 1);
    const y = clamp(Math.floor(bbox.y), 0, d.height - 1);
    const x2 = clamp(Math.ceil(bbox.x + bbox.w), 1, d.width);
    const y2 = clamp(Math.ceil(bbox.y + bbox.h), 1, d.height);
    const w = x2 - x;
    const h = y2 - y;
    if (w < 1 || h < 1) return;
    const frame = d.pixelFrames[frameIndex];
    if (!frame || frame.width !== beforeCanvas.width || frame.height !== beforeCanvas.height) return;
    let before: ImageData;
    let after: ImageData;
    try {
      before = ctx2d(beforeCanvas).getImageData(x, y, w, h);
      after = ctx2d(frame).getImageData(x, y, w, h);
    } catch {
      return;
    }
    const undo = () => {
      const cur = docRef.current!.pixelFrames[frameIndex];
      if (cur) { try { ctx2d(cur).putImageData(before, x, y); } catch { /* size changed */ } }
      afterHistory();
    };
    const redo = () => {
      const cur = docRef.current!.pixelFrames[frameIndex];
      if (cur) { try { ctx2d(cur).putImageData(after, x, y); } catch { /* size changed */ } }
      afterHistory();
    };
    historyRef.current.push({ label, undo, redo });
    coalesceRef.current = null;
    setHistTick((t) => t + 1);
    markDirty();
  }

  function applyObjectsJson(json: string) {
    const d = docRef.current!;
    d.objects = JSON.parse(json) as VecObject[];
    afterHistory();
  }

  function pushObjectsHistory(label: string, before: string, after: string) {
    if (before === after) return;
    const box = { before, after };
    historyRef.current.push({
      label,
      undo: () => applyObjectsJson(box.before),
      redo: () => applyObjectsJson(box.after),
    });
    coalesceRef.current = null;
    setHistTick((t) => t + 1);
    afterHistory();
  }

  function mutateObjects(label: string, mutate: (objects: VecObject[]) => void, coalesceKey?: string) {
    const d = docRef.current!;
    const before = JSON.stringify(d.objects);
    mutate(d.objects);
    const after = JSON.stringify(d.objects);
    if (before === after) return;
    const now = Date.now();
    const existing = coalesceKey && coalesceRef.current && coalesceRef.current.key === coalesceKey && now - coalesceRef.current.time < 900 && historyRef.current.undoStack.length > 0;
    if (existing && coalesceKey) {
      coalesceRef.current!.box.after = after;
      coalesceRef.current!.time = now;
    } else {
      const box = { before, after };
      historyRef.current.push({
        label,
        undo: () => applyObjectsJson(box.before),
        redo: () => applyObjectsJson(box.after),
      });
      coalesceRef.current = coalesceKey ? { key: coalesceKey, time: now, box } : null;
      setHistTick((t) => t + 1);
    }
    layerCoalesceRef.current = null;
    afterHistory();
  }

  function setLayerProps(id: string, patch: Partial<PaintLayer>, label: string, coalesceKey?: string) {
    const d = docRef.current!;
    const layer = d.layers.find((l) => l.id === id);
    if (!layer) return;
    const prev: Record<string, unknown> = {};
    for (const key of Object.keys(patch)) prev[key] = (layer as unknown as Record<string, unknown>)[key];
    const apply = (props: Partial<PaintLayer>) => {
      const cur = docRef.current!.layers.find((l) => l.id === id);
      if (cur) Object.assign(cur, props);
      afterHistory();
    };
    const now = Date.now();
    if (coalesceKey && layerCoalesceRef.current && layerCoalesceRef.current.key === coalesceKey && layerCoalesceRef.current.id === id && now - layerCoalesceRef.current.time < 900) {
      Object.assign(layer, patch);
      Object.assign(layerCoalesceRef.current.box.redo, patch);
      layerCoalesceRef.current.time = now;
      afterHistory();
      return;
    }
    const box = { undo: prev as Partial<PaintLayer>, redo: { ...patch } };
    historyRef.current.push({ label, undo: () => apply(box.undo), redo: () => apply(box.redo) });
    layerCoalesceRef.current = coalesceKey ? { key: coalesceKey, time: now, box, id } : null;
    coalesceRef.current = null;
    Object.assign(layer, patch);
    setHistTick((t) => t + 1);
    afterHistory();
  }

  function applyMotionJson(json: string) {
    setMotion(JSON.parse(json) as MotionState);
    afterHistory();
  }

  function mutateMotion(label: string, mutate: (m: MotionState) => MotionState) {
    const before = JSON.stringify(motionRef.current);
    const next = mutate(motionRef.current);
    const after = JSON.stringify(next);
    if (before === after) return;
    setMotion(next);
    const box = { before, after };
    historyRef.current.push({ label, undo: () => applyMotionJson(box.before), redo: () => applyMotionJson(box.after) });
    coalesceRef.current = null;
    setHistTick((t) => t + 1);
    afterHistory();
  }

  function activeLayer(): PaintLayer {
    const d = docRef.current!;
    return d.layers.find((l) => l.id === d.activeLayerId) ?? d.layers[d.layers.length - 1];
  }

  function canEditLayer(): boolean {
    const layer = activeLayer();
    if (!layer) return false;
    if (layer.locked) {
      toast("This layer is locked. Unlock it to edit.", "error");
      return false;
    }
    if (!layer.visible) {
      toast("Show this layer before you edit it.", "error");
      return false;
    }
    return true;
  }

  function selectLayer(id: string) {
    const d = docRef.current!;
    if (!d.layers.some((l) => l.id === id)) return;
    d.activeLayerId = id;
    bump();
    scheduleRender();
  }

  function nextLayerName(d: StudioDoc): string {
    let n = d.layers.length + 1;
    const names = new Set(d.layers.map((l) => l.name));
    while (names.has(`Layer ${n}`)) n++;
    return `Layer ${n}`;
  }

  function addLayer() {
    const d = docRef.current!;
    const idx = d.layers.findIndex((l) => l.id === d.activeLayerId);
    const insertAt = idx >= 0 ? idx + 1 : d.layers.length;
    const prevActive = d.activeLayerId;
    const layer = makeLayer(nextLayerName(d), d.width, d.height);
    const apply = (present: boolean) => {
      const cur = docRef.current!;
      const at = cur.layers.findIndex((l) => l.id === layer.id);
      if (present) {
        if (at < 0) cur.layers.splice(Math.min(insertAt, cur.layers.length), 0, layer);
        cur.activeLayerId = layer.id;
      } else {
        if (at >= 0) cur.layers.splice(at, 1);
        cur.activeLayerId = cur.layers.some((l) => l.id === prevActive) ? prevActive : cur.layers[Math.min(insertAt - 1, cur.layers.length - 1)]?.id ?? cur.layers[0]?.id ?? "";
      }
      afterHistory();
    };
    apply(true);
    historyRef.current.push({ label: "Add layer", undo: () => apply(false), redo: () => apply(true) });
    coalesceRef.current = null;
    layerCoalesceRef.current = null;
    setHistTick((t) => t + 1);
    markDirty();
  }

  function duplicateLayer() {
    const d = docRef.current!;
    const source = activeLayer();
    const idx = d.layers.findIndex((l) => l.id === source.id);
    const insertAt = idx >= 0 ? idx + 1 : d.layers.length;
    const copy = makeLayer(`${source.name} copy`, d.width, d.height);
    ctx2d(copy.canvas).drawImage(source.canvas, 0, 0);
    copy.opacity = source.opacity;
    copy.blend = source.blend;
    copy.visible = source.visible;
    const prevActive = d.activeLayerId;
    const apply = (present: boolean) => {
      const cur = docRef.current!;
      const at = cur.layers.findIndex((l) => l.id === copy.id);
      if (present) {
        if (at < 0) cur.layers.splice(Math.min(insertAt, cur.layers.length), 0, copy);
        cur.activeLayerId = copy.id;
      } else {
        if (at >= 0) cur.layers.splice(at, 1);
        cur.activeLayerId = cur.layers.some((l) => l.id === prevActive) ? prevActive : cur.layers[Math.max(0, Math.min(insertAt - 1, cur.layers.length - 1))]?.id ?? "";
      }
      afterHistory();
    };
    apply(true);
    historyRef.current.push({ label: "Duplicate layer", undo: () => apply(false), redo: () => apply(true) });
    coalesceRef.current = null;
    layerCoalesceRef.current = null;
    setHistTick((t) => t + 1);
    markDirty();
    toast("Layer duplicated.");
  }

  function deleteLayer(id: string) {
    const d = docRef.current!;
    if (d.layers.length <= 1) {
      toast("Keep at least one layer.", "error");
      return;
    }
    const index = d.layers.findIndex((l) => l.id === id);
    if (index < 0) return;
    const layer = d.layers[index];
    const prevActive = d.activeLayerId;
    const apply = (remove: boolean) => {
      const cur = docRef.current!;
      const curIdx = cur.layers.findIndex((l) => l.id === id);
      if (remove) {
        if (curIdx >= 0) cur.layers.splice(curIdx, 1);
        if (cur.activeLayerId === id) cur.activeLayerId = cur.layers[Math.min(index, cur.layers.length - 1)]?.id ?? cur.layers[0]?.id ?? "";
      } else {
        if (curIdx < 0) cur.layers.splice(Math.min(index, cur.layers.length), 0, layer);
        cur.activeLayerId = prevActive;
      }
      afterHistory();
    };
    apply(true);
    historyRef.current.push({ label: "Delete layer", undo: () => apply(false), redo: () => apply(true) });
    coalesceRef.current = null;
    layerCoalesceRef.current = null;
    setHistTick((t) => t + 1);
    markDirty();
  }

  function moveLayer(dir: 1 | -1) {
    const d = docRef.current!;
    const idx = d.layers.findIndex((l) => l.id === d.activeLayerId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= d.layers.length) return;
    const beforeIds = d.layers.map((l) => l.id);
    const afterIds = [...beforeIds];
    [afterIds[idx], afterIds[target]] = [afterIds[target], afterIds[idx]];
    const fallback = [...d.layers];
    const apply = (ids: string[]) => {
      const cur = docRef.current!;
      const map = new Map<string, PaintLayer>();
      fallback.forEach((l) => map.set(l.id, l));
      cur.layers.forEach((l) => map.set(l.id, l));
      cur.layers = ids.map((id) => map.get(id)).filter(Boolean) as PaintLayer[];
      if (!cur.layers.some((l) => l.id === cur.activeLayerId)) cur.activeLayerId = cur.layers[cur.layers.length - 1]?.id ?? "";
      afterHistory();
    };
    historyRef.current.push({ label: "Reorder layers", undo: () => apply(beforeIds), redo: () => apply(afterIds) });
    coalesceRef.current = null;
    layerCoalesceRef.current = null;
    setHistTick((t) => t + 1);
    apply(afterIds);
  }

  function mergeDown() {
    const d = docRef.current!;
    const activeIdx = d.layers.findIndex((l) => l.id === d.activeLayerId);
    if (activeIdx <= 0) {
      toast("There is no layer below to merge into.", "error");
      return;
    }
    const top = d.layers[activeIdx];
    const below = d.layers[activeIdx - 1];
    const belowId = below.id;
    const belowBefore = cloneCanvas(below.canvas);
    const belowOpacity = below.opacity;
    const belowBlend = below.blend;
    const merged = makeCanvas(d.width, d.height);
    const mctx = ctx2d(merged);
    mctx.globalAlpha = below.opacity;
    mctx.drawImage(below.canvas, 0, 0);
    mctx.globalAlpha = top.opacity;
    mctx.globalCompositeOperation = top.blend;
    mctx.drawImage(top.canvas, 0, 0);
    const apply = (mergedState: boolean) => {
      const cur = docRef.current!;
      const curBelow = cur.layers.find((l) => l.id === belowId);
      if (!curBelow) return;
      if (mergedState) {
        curBelow.canvas = cloneCanvas(merged);
        curBelow.opacity = 1;
        curBelow.blend = "source-over";
        const at = cur.layers.findIndex((l) => l.id === top.id);
        if (at >= 0) cur.layers.splice(at, 1);
        cur.activeLayerId = belowId;
      } else {
        curBelow.canvas = cloneCanvas(belowBefore);
        curBelow.opacity = belowOpacity;
        curBelow.blend = belowBlend;
        if (!cur.layers.some((l) => l.id === top.id)) cur.layers.splice(Math.min(activeIdx, cur.layers.length), 0, top);
        cur.activeLayerId = top.id;
      }
      afterHistory();
    };
    apply(true);
    historyRef.current.push({ label: "Merge down", undo: () => apply(false), redo: () => apply(true) });
    coalesceRef.current = null;
    layerCoalesceRef.current = null;
    setHistTick((t) => t + 1);
    markDirty();
  }

  function flattenLayers() {
    const d = docRef.current!;
    const before = captureSnapshot();
    const flat = makeCanvas(d.width, d.height);
    const tempDoc: StudioDoc = { ...d, layers: d.layers.map((l) => ({ ...l })), objects: [] };
    drawRasterContent(ctx2d(flat), tempDoc, {});
    const layer = makeLayer("Flattened", d.width, d.height);
    ctx2d(layer.canvas).drawImage(flat, 0, 0);
    d.layers = [layer];
    d.activeLayerId = layer.id;
    const after = captureSnapshot();
    historyRef.current.push({ label: "Flatten layers", undo: () => restoreSnapshot(before), redo: () => restoreSnapshot(after) });
    coalesceRef.current = null;
    layerCoalesceRef.current = null;
    setHistTick((t) => t + 1);
    afterHistory();
    toast("Layers flattened.");
  }

  function clearLayer() {
    if (!canEditLayer()) return;
    const d = docRef.current!;
    const layer = activeLayer();
    const before = cloneCanvas(layer.canvas);
    ctx2d(layer.canvas).clearRect(0, 0, d.width, d.height);
    pushLayerPatch("Clear layer", layer.id, before, { x: 0, y: 0, w: d.width, h: d.height });
    bump();
    scheduleRender();
  }

  function newDocument(width: number, height: number, bg: string) {
    lineDraftRef.current = null;
    const d = docRef.current!;
    runWithSnapshot("New document", () => {
      d.width = width;
      d.height = height;
      d.bg = bg;
      if (modeRef.current === "whiteboard" && bg === "#ffffff") {
        boardPrevRef.current = { bg: "#ffffff", fg, shapeFill };
        d.bg = BOARD_BG;
      }
      const layer = makeLayer("Layer 1", width, height);
      d.layers = [layer];
      d.activeLayerId = layer.id;
      d.objects = [];
      d.pixelFrames = [makeCanvas(width, height)];
      d.activeFrame = 0;
      setMotion(defaultMotion());
      setPhoto(defaultPhotoAdjust());
    });
    setSelectedIds([]);
    selectionRef.current = null;
    setHasSelection(false);
    updateTextEdit(null);
    setCropRect(null);
    setTrackId("");
    setPlayTime(0);
    playTimeRef.current = 0;
    fitView();
    toast(`New ${width} × ${height} canvas.`);
  }

  function resizeDocument(width: number, height: number) {
    if (width === docRef.current!.width && height === docRef.current!.height) return;
    runWithSnapshot("Resize canvas", () => {
      const d = docRef.current!;
      d.layers.forEach((layer) => {
        const c = makeCanvas(width, height);
        ctx2d(c).drawImage(layer.canvas, 0, 0);
        layer.canvas = c;
      });
      d.pixelFrames = d.pixelFrames.map((f) => {
        const c = makeCanvas(width, height);
        ctx2d(c).drawImage(f, 0, 0);
        return c;
      });
      d.width = width;
      d.height = height;
    });
    setCropRect(null);
    fitView();
    toast(`Canvas resized to ${width} × ${height}.`);
  }

  function cropDocument(rect: Box) {
    runWithSnapshot("Crop", () => {
      const d = docRef.current!;
      const r = clampBox(rect, d.width, d.height);
      const crop = (src: HTMLCanvasElement) => {
        const c = makeCanvas(r.w, r.h);
        ctx2d(c).drawImage(src, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
        return c;
      };
      d.layers.forEach((l) => { l.canvas = crop(l.canvas); });
      d.pixelFrames = d.pixelFrames.map(crop);
      for (const o of d.objects) { o.x -= r.x; o.y -= r.y; }
      d.width = r.w;
      d.height = r.h;
    });
    selectionRef.current = null;
    setHasSelection(false);
  }

  function rotateDocument() {
    runWithSnapshot("Rotate 90°", () => {
      const d = docRef.current!;
      const ow = d.width;
      const oh = d.height;
      const transform = (src: HTMLCanvasElement) => {
        const c = makeCanvas(oh, ow);
        const ctx = ctx2d(c);
        ctx.translate(oh, 0);
        ctx.rotate(Math.PI / 2);
        ctx.drawImage(src, 0, 0);
        return c;
      };
      d.layers.forEach((l) => { l.canvas = transform(l.canvas); });
      d.pixelFrames = d.pixelFrames.map(transform);
      for (const o of d.objects) {
        if ((o.type === "line" || o.type === "arrow") && !(o.startId || o.endId)) {
          const e = resolveEndpoints(o, d.objects);
          const p1x = oh - e.y1;
          const p1y = e.x1;
          const p2x = oh - e.y2;
          const p2y = e.x2;
          o.x = p1x;
          o.y = p1y;
          o.w = p2x - p1x;
          o.h = p2y - p1y;
        } else {
          const cx = o.x + o.w / 2;
          const cy = o.y + o.h / 2;
          const ncx = oh - cy;
          const ncy = cx;
          const nw = o.h;
          const nh = o.w;
          o.x = ncx - nw / 2;
          o.y = ncy - nh / 2;
          o.w = nw;
          o.h = nh;
          o.rotation = (o.rotation + 90) % 360;
          if (o.nodes) {
            for (const n of o.nodes) {
              const oldX = n.x;
              const oldY = n.y;
              n.x = 1 - oldY;
              n.y = oldX;
              const ix = n.inX;
              const iy = n.inY;
              n.inX = -iy;
              n.inY = ix;
              const ox = n.outX;
              const oy = n.outY;
              n.outX = -oy;
              n.outY = ox;
            }
          }
        }
      }
      d.width = oh;
      d.height = ow;
    });
    selectionRef.current = null;
    setHasSelection(false);
    setCropRect(null);
    fitView();
    toast("Canvas rotated 90°.");
  }

  function flipDocument(horizontal: boolean) {
    runWithSnapshot(horizontal ? "Flip horizontal" : "Flip vertical", () => {
      const d = docRef.current!;
      const w = d.width;
      const h = d.height;
      const transform = (src: HTMLCanvasElement) => {
        const c = makeCanvas(w, h);
        const ctx = ctx2d(c);
        if (horizontal) {
          ctx.translate(w, 0);
          ctx.scale(-1, 1);
        } else {
          ctx.translate(0, h);
          ctx.scale(1, -1);
        }
        ctx.drawImage(src, 0, 0);
        return c;
      };
      d.layers.forEach((l) => { l.canvas = transform(l.canvas); });
      d.pixelFrames = d.pixelFrames.map(transform);
      for (const o of d.objects) {
        if ((o.type === "line" || o.type === "arrow") && !(o.startId || o.endId)) {
          const e = resolveEndpoints(o, d.objects);
          if (horizontal) {
            const p1x = w - e.x1;
            const p2x = w - e.x2;
            o.x = p1x;
            o.y = e.y1;
            o.w = p2x - p1x;
            o.h = e.y2 - e.y1;
          } else {
            const p1y = h - e.y1;
            const p2y = h - e.y2;
            o.x = e.x1;
            o.y = p1y;
            o.w = e.x2 - e.x1;
            o.h = p2y - p1y;
          }
        } else {
          if (horizontal) {
            o.x = w - o.x - o.w;
            o.rotation = -o.rotation;
          } else {
            o.y = h - o.y - o.h;
            o.rotation = -o.rotation;
          }
          if (o.nodes) {
            for (const n of o.nodes) {
              if (horizontal) {
                n.x = 1 - n.x;
                n.inX = -n.inX;
                n.outX = -n.outX;
              } else {
                n.y = 1 - n.y;
                n.inY = -n.inY;
                n.outY = -n.outY;
              }
            }
          }
        }
      }
    });
    selectionRef.current = null;
    setHasSelection(false);
    toast(horizontal ? "Canvas flipped horizontally." : "Canvas flipped vertically.");
  }

  function beginDocumentCrop() {
    if (modeRef.current !== "photo") switchMode("photo");
    else setTool("crop");
    toast("Drag over the canvas to choose a crop area, then click Apply crop.");
  }

  function applyCrop() {
    const d = docRef.current!;
    if (!cropRect) {
      toast("Drag on the canvas with the Crop tool to choose an area first.", "error");
      return;
    }
    const rect = clampBox(cropRect, d.width, d.height);
    if (rect.w < 4 || rect.h < 4) {
      toast("The crop area is too small.", "error");
      return;
    }
    cropDocument(rect);
    setCropRect(null);
    fitView();
    toast(`Cropped to ${rect.w} × ${rect.h}.`);
  }

  function applyPhotoToLayer() {
    if (!canEditLayer()) return;
    const d = docRef.current!;
    const layer = activeLayer();
    const before = cloneCanvas(layer.canvas);
    const baked = bakePhoto(layer.canvas, photoRef.current);
    layer.canvas = baked;
    pushLayerPatch("Apply photo adjustments", layer.id, before, { x: 0, y: 0, w: d.width, h: d.height });
    setPhoto(defaultPhotoAdjust());
    bump();
    scheduleRender();
    toast("Adjustments applied to the layer.");
  }

  function updateTextEdit(next: TextEditState | null) {
    textEditRef.current = next;
    setTextEdit(next);
  }

  async function openImageFile(file: File) {
    if (!file.type.startsWith("image/")) {
      toast("Choose an image file.", "error");
      return;
    }
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImageFromUrl(url);
      loadImageIntoDoc(img, file.name);
    } catch (err) {
      toast(err instanceof Error ? err.message : "The image could not be opened.", "error");
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function loadImageIntoDoc(img: HTMLImageElement | HTMLCanvasElement, name: string) {
    const d = docRef.current!;
    const iw = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
    const ih = img instanceof HTMLImageElement ? img.naturalHeight : img.height;
    if (!iw || !ih) {
      toast("The image has no pixels.", "error");
      return;
    }
    const before = captureSnapshot();
    const layer = makeLayer(name.replace(/\.[^.]+$/, "").trim().slice(0, 26) || "Image", d.width, d.height);
    const ctx = ctx2d(layer.canvas);
    const scale = Math.min(d.width / iw, d.height / ih, 1);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.drawImage(img, (d.width - dw) / 2, (d.height - dh) / 2, dw, dh);
    const idx = d.layers.findIndex((l) => l.id === d.activeLayerId);
    d.layers.splice(idx >= 0 ? idx + 1 : d.layers.length, 0, layer);
    d.activeLayerId = layer.id;
    const after = captureSnapshot();
    historyRef.current.push({ label: "Open image", undo: () => restoreSnapshot(before), redo: () => restoreSnapshot(after) });
    coalesceRef.current = null;
    layerCoalesceRef.current = null;
    setHistTick((t) => t + 1);
    afterHistory();
    toast(`Added “${layer.name}” as a new layer.`);
  }

  function openSampleImage() {
    loadImageIntoDoc(makeSampleArtwork(), "Sample artwork");
  }

  async function applySavedProject(project: SavedProject, recordHistory: boolean, isCancelled = () => false) {
    const width = clamp(Math.round(project.width), 16, 4096);
    const height = clamp(Math.round(project.height), 16, 4096);
    const before = recordHistory ? captureSnapshot() : null;
    const layers: PaintLayer[] = [];
    for (const saved of project.layers) {
      const canvas = makeCanvas(width, height);
      const img = await loadImageFromBlob(saved.png);
      ctx2d(canvas).drawImage(img, 0, 0, width, height);
      layers.push({
        id: saved.id || uid("layer"),
        name: saved.name || `Layer ${layers.length + 1}`,
        visible: saved.visible !== false,
        locked: Boolean(saved.locked),
        opacity: Number.isFinite(saved.opacity) ? clamp(saved.opacity, 0, 1) : 1,
        blend: (saved.blend as BlendMode) || "source-over",
        canvas,
      });
    }
    const frames: HTMLCanvasElement[] = [];
    for (const blob of project.frames ?? []) {
      const canvas = makeCanvas(width, height);
      const img = await loadImageFromBlob(blob);
      ctx2d(canvas).drawImage(img, 0, 0, width, height);
      frames.push(canvas);
    }
    if (frames.length === 0) frames.push(makeCanvas(width, height));
    if (isCancelled()) return;
    lineDraftRef.current = null;
    const d = docRef.current!;
    d.width = width;
    d.height = height;
    d.bg = project.bg || "#ffffff";
    d.layers = layers.length > 0 ? layers : [makeLayer("Layer 1", width, height)];
    d.activeLayerId = d.layers.some((l) => l.id === project.activeLayerId) ? project.activeLayerId : d.layers[d.layers.length - 1].id;
    d.objects = Array.isArray(project.objects) ? project.objects : [];
    d.pixelFrames = frames;
    d.activeFrame = clamp(Math.round(project.activeFrame || 0), 0, frames.length - 1);
    const m = project.motion ?? defaultMotion();
    const nextMotion: MotionState = {
      duration: Number(m.duration) || 5,
      fps: Number(m.fps) || 24,
      loop: m.loop !== false,
      ease: m.ease || "easeInOut",
      tracks: m.tracks && typeof m.tracks === "object" ? m.tracks : {},
    };
    const nextPhoto = { ...defaultPhotoAdjust(), ...(project.photo ?? {}) };
    motionRef.current = nextMotion;
    photoRef.current = nextPhoto;
    setMotion(nextMotion);
    setPhoto(nextPhoto);
    if (project.mode && MODES.some((item) => item.id === project.mode)) {
      setMode(project.mode);
      setTool(DEFAULT_TOOL[project.mode]);
      if (project.mode === "whiteboard") {
        if (!isLightHex(d.bg) && !isLightHex(fg)) setFg(BOARD_INK);
        if (d.bg === BOARD_BG) boardPrevRef.current = { bg: "#ffffff", fg: "#1f2937", shapeFill: "fill" };
        if (shapeFill === "fill") setShapeFill("stroke");
      }
    }
    setSelectedIds([]);
    updateTextEdit(null);
    setCropRect(null);
    selectionRef.current = null;
    setHasSelection(false);
    penRef.current = null;
    setPenCount(0);
    setTrackId("");
    if (recordHistory && before) {
      const after = captureSnapshot();
      historyRef.current.push({ label: "Open project", undo: () => restoreSnapshot(before), redo: () => restoreSnapshot(after) });
      setHistTick((t) => t + 1);
    }
    layerCoalesceRef.current = null;
    coalesceRef.current = null;
    afterHistory();
  }

  async function saveProjectFile() {
    try {
      const project = await createSavedProject(docRef.current!, motionRef.current, photoRef.current, modeRef.current);
      const json = await savedProjectToJson(project);
      downloadBlob(new Blob([json], { type: "application/json" }), "drawing-studio-project.json");
      toast("Project saved as a file.");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not save the project.", "error");
    }
  }

  async function openProjectFile(file: File) {
    try {
      const text = await file.text();
      const project = await readProjectJson(text);
      await applySavedProject(project, true);
      fitView();
      toast("Project opened.");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not open the project.", "error");
    }
  }

  function applyTemplate(kind: "flowchart" | "kanban" | "mindmap") {
    const d = docRef.current!;
    const tpl = whiteboardTemplate(kind, d.width, d.height);
    mutateObjects(`Insert ${kind} template`, (objects) => {
      const frames = tpl.filter((o) => o.type === "frame");
      const rest = tpl.filter((o) => o.type !== "frame");
      objects.unshift(...frames);
      objects.push(...rest);
    });
    toast(`${kind[0].toUpperCase()}${kind.slice(1)} template added. Undo removes it.`);
  }

  function applyComicLayout(kind: "splash" | "grid2x2" | "rows3" | "top1bottom2" | "top2bottom1") {
    const d = docRef.current!;
    const panels = comicPanels(kind, d.width, d.height);
    mutateObjects("Add comic panels", (objects) => {
      objects.unshift(...panels);
    });
    setSelectedIds([]);
    toast("Panels added. Drag art over them; select panels to resize or delete.");
  }

  function addPixelFrame(duplicate: boolean) {
    const d = docRef.current!;
    const index = d.activeFrame + 1;
    const frame = duplicate ? cloneCanvas(d.pixelFrames[d.activeFrame]) : makeCanvas(d.width, d.height);
    const prevActive = d.activeFrame;
    const apply = (present: boolean) => {
      const cur = docRef.current!;
      if (present) {
        if (!cur.pixelFrames.includes(frame)) cur.pixelFrames.splice(Math.min(index, cur.pixelFrames.length), 0, frame);
        cur.activeFrame = Math.min(index, cur.pixelFrames.length - 1);
      } else {
        if (cur.pixelFrames.length > 1) cur.pixelFrames.splice(Math.min(index, cur.pixelFrames.length - 1), 1);
        cur.activeFrame = Math.min(prevActive, cur.pixelFrames.length - 1);
      }
      afterHistory();
    };
    apply(true);
    historyRef.current.push({ label: duplicate ? "Duplicate frame" : "Add frame", undo: () => apply(false), redo: () => apply(true) });
    coalesceRef.current = null;
    setHistTick((t) => t + 1);
    markDirty();
  }

  function deletePixelFrame() {
    const d = docRef.current!;
    if (d.pixelFrames.length <= 1) {
      toast("Keep at least one frame.", "error");
      return;
    }
    const index = d.activeFrame;
    const removed = d.pixelFrames[index];
    const apply = (present: boolean) => {
      const cur = docRef.current!;
      if (present) {
        cur.pixelFrames.splice(Math.min(index, cur.pixelFrames.length - 1), 1);
        cur.activeFrame = Math.min(index, cur.pixelFrames.length - 1);
      } else {
        cur.pixelFrames.splice(Math.min(index, cur.pixelFrames.length), 0, removed);
        cur.activeFrame = Math.min(index, cur.pixelFrames.length - 1);
      }
      afterHistory();
    };
    apply(true);
    historyRef.current.push({ label: "Delete frame", undo: () => apply(false), redo: () => apply(true) });
    coalesceRef.current = null;
    setHistTick((t) => t + 1);
    markDirty();
  }

  function selectFrame(index: number) {
    const d = docRef.current!;
    d.activeFrame = clamp(index, 0, d.pixelFrames.length - 1);
    bump();
    scheduleRender();
  }

  function seekTime(t: number) {
    const next = clamp(t, 0, motionRef.current.duration);
    playTimeRef.current = next;
    setPlayTime(next);
    scheduleRender();
  }

  function setKeyframe() {
    const id = trackId || docRef.current!.activeLayerId;
    if (!id) return;
    const t = Math.round(playTimeRef.current * 100) / 100;
    const kf: Keyframe = { t, x: kfDraft.x, y: kfDraft.y, scale: Math.max(0.05, kfDraft.scale), rotation: kfDraft.rotation, opacity: clamp(kfDraft.opacity, 0, 1) };
    mutateMotion("Set keyframe", (m) => {
      const list = [...(m.tracks[id] ?? [])];
      const at = list.findIndex((k) => Math.abs(k.t - t) < 0.02);
      if (at >= 0) list[at] = kf;
      else list.push(kf);
      list.sort((a, b) => a.t - b.t);
      return { ...m, tracks: { ...m.tracks, [id]: list } };
    });
    toast(`Keyframe saved at ${t.toFixed(2)}s.`);
  }

  function deleteKeyframe(id: string, index: number) {
    mutateMotion("Delete keyframe", (m) => {
      const list = [...(m.tracks[id] ?? [])];
      if (index < 0 || index >= list.length) return m;
      list.splice(index, 1);
      const tracks = { ...m.tracks };
      if (list.length === 0) delete tracks[id];
      else tracks[id] = list;
      return { ...m, tracks };
    });
  }

  function chooseFg(hex: string) {
    setFg(hex);
    setRecent((prev) => [hex, ...prev.filter((c) => c !== hex)].slice(0, 12));
  }

  function swapColors() {
    setFg(bgColor);
    setBgColor(fg);
  }

  function handleHexChange(value: string) {
    setHexInput(value);
    const normalized = normalizeHex(value);
    if (normalized) chooseFg(normalized);
  }

  function setRasterSelection(sel: RasterSelection | null) {
    selectionRef.current = sel;
    setHasSelection(Boolean(sel));
    scheduleRender();
  }

  function pickColorAt(pt: { x: number; y: number }) {
    const d = docRef.current!;
    const x = Math.floor(pt.x);
    const y = Math.floor(pt.y);
    if (x < 0 || y < 0 || x >= d.width || y >= d.height) return;
    const canvas = composeDocument(d, {
      scale: 1,
      background: d.bg === "transparent" ? "transparent" : d.bg,
      photo: modeRef.current === "photo" ? photoRef.current : null,
      includeObjects: true,
      includeRaster: true,
    });
    const data = ctx2d(canvas).getImageData(x, y, 1, 1).data;
    if (data[3] < 8) {
      toast("No color at this point.", "error");
      return;
    }
    chooseFg(rgbToHex(data[0], data[1], data[2]));
  }

  function pixelVariants(sx: number, sy: number, ex: number, ey: number) {
    const d = docRef.current!;
    const useX = pixelMirror === "x" || pixelMirror === "xy";
    const useY = pixelMirror === "y" || pixelMirror === "xy";
    const out: { x0: number; y0: number; x1: number; y1: number }[] = [];
    const xs = useX ? [false, true] : [false];
    const ys = useY ? [false, true] : [false];
    for (const mx of xs) {
      for (const my of ys) {
        out.push({
          x0: mx ? d.width - sx - pixelSize : sx,
          y0: my ? d.height - sy - pixelSize : sy,
          x1: mx ? d.width - ex - pixelSize : ex,
          y1: my ? d.height - ey - pixelSize : ey,
        });
      }
    }
    return out;
  }

  function drawPixelAt(frame: HTMLCanvasElement, px: number, py: number, erase: boolean) {
    const ctx = ctx2d(frame);
    for (const p of pixelVariants(px, py, px, py)) drawPixelBlock(ctx, p.x0, p.y0, pixelSize, fg, erase);
    ctx.globalCompositeOperation = "source-over";
  }

  function drawPixelShapeOn(ctx: CanvasRenderingContext2D, shapeTool: string, sx: number, sy: number, ex: number, ey: number, erase: boolean) {
    for (const v of pixelVariants(sx, sy, ex, ey)) {
      if (shapeTool === "pixel-line") {
        for (const [lx, ly] of linePoints(v.x0, v.y0, v.x1, v.y1)) drawPixelBlock(ctx, lx, ly, pixelSize, fg, erase);
      } else if (shapeTool === "pixel-rect") {
        drawPixelRect(ctx, v.x0, v.y0, v.x1, v.y1, false, pixelSize, fg, erase);
      } else {
        drawPixelEllipse(ctx, v.x0, v.y0, v.x1, v.y1, false, pixelSize, fg, erase);
      }
    }
    ctx.globalCompositeOperation = "source-over";
  }

  function pickPixelColor(px: number, py: number) {
    const d = docRef.current!;
    const frame = d.pixelFrames[d.activeFrame];
    if (!frame) return;
    const data = ctx2d(frame).getImageData(clamp(px, 0, d.width - 1), clamp(py, 0, d.height - 1), 1, 1).data;
    if (data[3] < 8) {
      toast("This pixel is transparent.", "error");
      return;
    }
    chooseFg(rgbToHex(data[0], data[1], data[2]));
  }

  function paletteFromFrame() {
    const d = docRef.current!;
    const frame = d.pixelFrames[d.activeFrame];
    if (!frame) return;
    const small = makeCanvas(64, 64);
    const ctx = ctx2d(small);
    ctx.drawImage(frame, 0, 0, 64, 64);
    const swatches = extractPalette(ctx.getImageData(0, 0, 64, 64).data, 12);
    if (swatches.length === 0) {
      toast("Draw something first. This frame is empty.", "error");
      return;
    }
    setPaletteColors(swatches.map((s) => s.hex));
    toast("Palette taken from the current frame.");
  }

  function shapeKindForDrag(d: DragState): ShapeKind {
    const t = d.objType;
    if (t === "line" || t === "arrow" || t === "rect" || t === "roundRect" || t === "ellipse" || t === "triangle" || t === "diamond" || t === "star") return t;
    return shapeKind;
  }

  function makePaintShape(kind: ShapeKind, sx: number, sy: number, ex: number, ey: number): VecObject {
    if (kind === "line" || kind === "arrow") {
      return defaultObject(kind, { id: "preview", x: sx, y: sy, w: ex - sx, h: ey - sy, fill: "none", stroke: fg, strokeWidth: shapeStrokeWidth, arrowEnd: true });
    }
    const x = Math.min(sx, ex);
    const y = Math.min(sy, ey);
    const w = Math.max(1, Math.abs(ex - sx));
    const h = Math.max(1, Math.abs(ey - sy));
    return defaultObject(kind as ObjectType, {
      id: "preview",
      x,
      y,
      w,
      h,
      fill: shapeFill === "fill" ? fg : "none",
      stroke: shapeFill === "stroke" ? fg : "none",
      strokeWidth: shapeStrokeWidth,
      radius: shapeRadius,
    });
  }

  function makeCreatedObject(d: DragState, idOverride?: string): VecObject {
    const d0 = docRef.current!;
    const sx = d.sx ?? 0;
    const sy = d.sy ?? 0;
    const ex = d.ex ?? sx;
    const ey = d.ey ?? sy;
    const x = Math.min(sx, ex);
    const y = Math.min(sy, ey);
    const w = Math.max(1, Math.abs(ex - sx));
    const h = Math.max(1, Math.abs(ey - sy));
    const type = d.objType ?? "rect";
    const id = idOverride ?? uid("obj");
    if (d.isPanel) {
      return defaultObject("frame", {
        id,
        x,
        y,
        w,
        h,
        fill: "#ffffff",
        stroke: "#111827",
        strokeWidth: Math.max(3, Math.round(d0.width / 350)),
        radius: 0,
        name: "Panel",
        text: "",
      });
    }
    if (type === "frame") {
      return defaultObject("frame", { id, x, y, w, h, fill: "none", stroke: "#94a3b8", strokeWidth: 2, radius: 8, text: "", name: "Section" });
    }
    if (type === "bubble" || type === "thought" || type === "caption") {
      return defaultObject(type, { id, x, y, w, h });
    }
    if (type === "line" || type === "arrow") {
      return defaultObject(type, { id, x: sx, y: sy, w: ex - sx, h: ey - sy, fill: "none", stroke: fg, strokeWidth: shapeStrokeWidth, arrowEnd: true });
    }
    const fillColor = shapeFill === "fill" ? fg : "none";
    return defaultObject(type, {
      id,
      x,
      y,
      w,
      h,
      fill: fillColor,
      stroke: shapeFill === "stroke" ? fg : "none",
      strokeWidth: shapeStrokeWidth,
      radius: shapeRadius,
      ...(modeRef.current === "whiteboard"
        ? { align: "center" as const, textColor: fillColor !== "none" && isLightHex(fillColor) ? "#111827" : fg }
        : {}),
    });
  }

  function autoSizeTextObject(obj: VecObject) {
    const d = docRef.current!;
    const probe = makeCanvas(8, 8);
    const ctx = ctx2d(probe);
    const size = obj.fontSize ?? 36;
    ctx.font = `${obj.italic ? "italic " : ""}${obj.bold ? "700" : "500"} ${size}px "${obj.fontFamily || "Manrope"}", sans-serif`;
    const lines = (obj.text ?? "").split("\n");
    let widest = 24;
    for (const line of lines) widest = Math.max(widest, ctx.measureText(line).width);
    const maxW = Math.max(60, d.width - obj.x - 8);
    obj.w = Math.min(Math.max(40, widest + 14), maxW);
    obj.h = Math.max(size * 1.3, lines.length * size * 1.28 + 8);
  }

  function drawRulers(cw: number, ch: number) {
    const top = topRulerRef.current;
    const left = leftRulerRef.current;
    if (!top || !left) return;
    const v = viewRef.current;
    const d = docRef.current!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const TOP_H = 20;
    const LEFT_W = 20;
    const setup = (cv: HTMLCanvasElement, w: number, h: number) => {
      const pw = Math.max(1, Math.round(w * dpr));
      const ph = Math.max(1, Math.round(h * dpr));
      if (cv.width !== pw || cv.height !== ph) {
        cv.width = pw;
        cv.height = ph;
      }
      const c = cv.getContext("2d");
      if (!c) return null;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, w, h);
      c.fillStyle = "rgba(10,12,16,0.9)";
      c.fillRect(0, 0, w, h);
      c.strokeStyle = "rgba(255,255,255,0.18)";
      c.fillStyle = "rgba(255,255,255,0.45)";
      c.font = "9px 'JetBrains Mono', monospace";
      c.textBaseline = "top";
      c.lineWidth = 1;
      return c;
    };
    const tc = setup(top, cw, TOP_H);
    const lc = setup(left, LEFT_W, ch);
    if (!tc || !lc) return;
    const step = niceStep(v.zoom);
    const minor = step / 5;
    const startX = Math.max(0, Math.floor((LEFT_W - v.x) / v.zoom / step) * step);
    for (let val = startX; val <= d.width; val += step) {
      const x = v.x + val * v.zoom;
      if (x < LEFT_W - 0.5 || x > cw) continue;
      tc.beginPath();
      tc.moveTo(x + 0.5, 7);
      tc.lineTo(x + 0.5, TOP_H);
      tc.stroke();
      tc.fillText(String(Math.round(val)), x + 3, 3);
    }
    const minorStartX = Math.max(0, Math.floor((LEFT_W - v.x) / v.zoom / minor) * minor);
    for (let val = minorStartX; val <= d.width; val += minor) {
      const x = v.x + val * v.zoom;
      if (x < LEFT_W || x > cw) continue;
      tc.beginPath();
      tc.moveTo(x + 0.5, TOP_H - 4);
      tc.lineTo(x + 0.5, TOP_H);
      tc.stroke();
    }
    const startY = Math.max(0, Math.floor((TOP_H - v.y) / v.zoom / step) * step);
    for (let val = startY; val <= d.height; val += step) {
      const y = v.y + val * v.zoom;
      if (y < TOP_H - 0.5 || y > ch) continue;
      lc.beginPath();
      lc.moveTo(7, y + 0.5);
      lc.lineTo(LEFT_W, y + 0.5);
      lc.stroke();
      lc.fillText(String(Math.round(val)), 3, y + 3);
    }
    const minorStartY = Math.max(0, Math.floor((TOP_H - v.y) / v.zoom / minor) * minor);
    for (let val = minorStartY; val <= d.height; val += minor) {
      const y = v.y + val * v.zoom;
      if (y < TOP_H || y > ch) continue;
      lc.beginPath();
      lc.moveTo(LEFT_W - 4, y + 0.5);
      lc.lineTo(LEFT_W, y + 0.5);
      lc.stroke();
    }
    tc.fillStyle = "rgba(10,12,16,0.97)";
    tc.fillRect(0, 0, LEFT_W, TOP_H);
    lc.fillStyle = "rgba(10,12,16,0.97)";
    lc.fillRect(0, 0, LEFT_W, TOP_H);
  }

  function renderView() {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const d = docRef.current!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.max(1, wrap.clientWidth);
    const ch = Math.max(1, wrap.clientHeight);
    const pw = Math.max(1, Math.round(cw * dpr));
    const ph = Math.max(1, Math.round(ch * dpr));
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = "#0d1015";
    ctx.fillRect(0, 0, cw, ch);
    if (mode === "whiteboard") {
      ctx.fillStyle = presentFrame ? "#0d1015" : d.bg === "transparent" ? "#f4f6f8" : d.bg;
      ctx.fillRect(0, 0, cw, ch);
      if (d.bg === "transparent") {
        const pattern = ctx.createPattern(getCheckerTile(), "repeat");
        if (pattern) { ctx.fillStyle = pattern; ctx.fillRect(0, 0, cw, ch); }
      }
    }
    const v = viewRef.current;
    const S = (x: number, y: number) => ({ x: v.x + x * v.zoom, y: v.y + y * v.zoom });
    const rectScreen = (b: Box) => {
      const p = S(b.x, b.y);
      return { x: p.x, y: p.y, w: b.w * v.zoom, h: b.h * v.zoom };
    };

    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.scale(v.zoom, v.zoom);
    const isTransparent = d.bg === "transparent";
    if (mode !== "whiteboard") {
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 36 / v.zoom;
    ctx.shadowOffsetY = 8 / v.zoom;
    ctx.fillStyle = isTransparent ? "#f4f6f8" : d.bg;
    ctx.fillRect(0, 0, d.width, d.height);
    ctx.restore();
    if (isTransparent) {
      const pattern = ctx.createPattern(getCheckerTile(), "repeat");
      if (pattern) {
        ctx.save();
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, d.width, d.height);
        ctx.restore();
      }
    }
    }
    ctx.save();
    if (mode !== "whiteboard") {
      ctx.beginPath();
      ctx.rect(0, 0, d.width, d.height);
      ctx.clip();
    } else if (presentFrame) {
      const frame = d.objects.find((o) => o.id === presentFrame);
      if (frame) {
        ctx.beginPath(); ctx.rect(frame.x, frame.y, frame.w, frame.h); ctx.clip();
        ctx.fillStyle = d.bg === "transparent" ? "#ffffff" : d.bg;
        ctx.fillRect(frame.x, frame.y, frame.w, frame.h);
      }
    }

    const currentMode = mode;
    if (currentMode === "pixel") {
      const active = pixelPlaying ? playFrameRef.current : d.activeFrame;
      ctx.imageSmoothingEnabled = false;
      const drawFrame = (idx: number, alpha: number) => {
        const f = d.pixelFrames[idx];
        if (!f) return;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.drawImage(f, 0, 0);
        ctx.restore();
      };
      if (onion && !pixelPlaying) {
        drawFrame(active - 1, 0.28);
        drawFrame(active + 1, 0.18);
      }
      drawFrame(active, 1);
      if (v.zoom >= 6) {
        ctx.save();
        ctx.lineWidth = 1 / v.zoom;
        ctx.strokeStyle = "rgba(100,116,139,0.22)";
        ctx.beginPath();
        const gx0 = Math.max(0, Math.floor(-v.x / v.zoom));
        const gx1 = Math.min(d.width, Math.ceil((cw - v.x) / v.zoom));
        const gy0 = Math.max(0, Math.floor(-v.y / v.zoom));
        const gy1 = Math.min(d.height, Math.ceil((ch - v.y) / v.zoom));
        for (let x = gx0; x <= gx1; x++) {
          ctx.moveTo(x, gy0);
          ctx.lineTo(x, gy1);
        }
        for (let y = gy0; y <= gy1; y++) {
          ctx.moveTo(gx0, y);
          ctx.lineTo(gx1, y);
        }
        ctx.stroke();
        ctx.restore();
      }
      ctx.imageSmoothingEnabled = true;
      const dgPixel = dragRef.current;
      if (dgPixel && dgPixel.kind === "pixel-shape" && dgPixel.shapeTool) {
        ctx.save();
        ctx.globalAlpha = 0.85;
        drawPixelShapeOn(ctx, dgPixel.shapeTool, Math.round(dgPixel.sx!), Math.round(dgPixel.sy!), Math.round(dgPixel.ex!), Math.round(dgPixel.ey!), false);
        ctx.restore();
      }
    } else {
      if (!presentFrame && (showGrid || currentMode === "whiteboard")) {
        if (v.zoom * GRID >= 5) {
          const darkSurface = d.bg !== "transparent" && !isLightHex(d.bg);
          ctx.save();
          ctx.lineWidth = 1 / v.zoom;
          ctx.strokeStyle =
            currentMode === "whiteboard" && !showGrid
              ? darkSurface ? "rgba(255,255,255,0.07)" : "rgba(100,116,139,0.13)"
              : darkSurface ? "rgba(255,255,255,0.11)" : "rgba(100,116,139,0.19)";
          ctx.beginPath();
          const left = currentMode === "whiteboard" ? Math.floor(-v.x / v.zoom / GRID) * GRID : 0;
          const top = currentMode === "whiteboard" ? Math.floor(-v.y / v.zoom / GRID) * GRID : 0;
          const right = currentMode === "whiteboard" ? (cw - v.x) / v.zoom : d.width;
          const bottom = currentMode === "whiteboard" ? (ch - v.y) / v.zoom : d.height;
          for (let x = left; x <= right; x += GRID) {
            ctx.moveTo(x, top);
            ctx.lineTo(x, bottom);
          }
          for (let y = top; y <= bottom; y += GRID) {
            ctx.moveTo(left, y);
            ctx.lineTo(right, y);
          }
          ctx.stroke();
          ctx.restore();
        }
      }
      const showRasterNow = currentMode === "paint" || currentMode === "photo" || currentMode === "motion" || showRaster;
      const photoNow = currentMode === "photo" ? photo : null;
      drawRasterContent(ctx, d, { photo: photoNow, showRaster: showRasterNow, motion: currentMode === "motion" ? motion : null, time: currentMode === "motion" ? playTimeRef.current : null });
      drawVectorContent(ctx, d, { motion: currentMode === "motion" ? motion : null, time: currentMode === "motion" ? playTimeRef.current : null });
      const dg = dragRef.current;
      if (dg && dg.kind === "raster-move" && dg.float) ctx.drawImage(dg.float.canvas, dg.float.x, dg.float.y);
      if (dg && (dg.kind === "paint-shape" || dg.kind === "object-create")) {
        const preview = dg.kind === "paint-shape" ? makePaintShape(shapeKindForDrag(dg), dg.sx!, dg.sy!, dg.ex!, dg.ey!) : makeCreatedObject(dg, "preview");
        ctx.save();
        ctx.globalAlpha = 0.88;
        drawObject(ctx, preview, d.objects);
        ctx.restore();
      }
      if (dg && dg.kind === "gradient") {
        ctx.save();
        if (selectionRef.current) ctx.clip(selectionRef.current.path);
        const g = gradientType === "radial"
          ? ctx.createRadialGradient(dg.sx!, dg.sy!, 0, dg.sx!, dg.sy!, Math.max(1, Math.hypot(dg.ex! - dg.sx!, dg.ey! - dg.sy!)))
          : ctx.createLinearGradient(dg.sx!, dg.sy!, dg.ex!, dg.ey!);
        g.addColorStop(0, fg);
        g.addColorStop(1, bgColor);
        ctx.globalAlpha = 0.8;
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, d.width, d.height);
        ctx.restore();
      }
      if (dg && dg.kind === "freehand" && dg.pathPoints && dg.pathPoints.length > 1) {
        ctx.save();
        ctx.strokeStyle = fg;
        ctx.lineWidth = shapeStrokeWidth;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(dg.pathPoints[0].x, dg.pathPoints[0].y);
        for (let i = 1; i < dg.pathPoints.length; i++) ctx.lineTo(dg.pathPoints[i].x, dg.pathPoints[i].y);
        ctx.stroke();
        ctx.restore();
      }
      const pen = penRef.current;
      if (pen && pen.points.length > 0) {
        ctx.save();
        ctx.strokeStyle = fg;
        ctx.fillStyle = fg;
        ctx.lineWidth = shapeStrokeWidth;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        const pts = pen.points;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i];
          const b = pts[i + 1];
          ctx.bezierCurveTo(a.x + a.outX, a.y + a.outY, b.x + b.inX, b.y + b.inY, b.x, b.y);
        }
        ctx.stroke();
        for (const p of pts) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4 / v.zoom, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fill();
          ctx.lineWidth = 1.5 / v.zoom;
          ctx.strokeStyle = ACCENT;
          ctx.stroke();
          if (p.outX || p.outY) {
            ctx.beginPath();
            ctx.moveTo(p.x + p.inX, p.y + p.inY);
            ctx.lineTo(p.x + p.outX, p.y + p.outY);
            ctx.strokeStyle = "rgba(96,165,250,.9)";
            ctx.lineWidth = 1 / v.zoom;
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(p.x + p.outX, p.y + p.outY, 3 / v.zoom, 0, Math.PI * 2);
            ctx.fillStyle = "#60a5fa";
            ctx.fill();
            ctx.beginPath();
            ctx.arc(p.x + p.inX, p.y + p.inY, 3 / v.zoom, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
      if (dg && dg.kind === "connector" && dg.startAnchor) {
        if (dg.connectorRoute === "curved" || dg.connectorRoute === "elbow") {
          const preview = makeConnector("arrow", [dg.startAnchor, { x: dg.ex!, y: dg.ey! }]);
          preview.route = dg.connectorRoute;
          drawObject(ctx, preview, []);
        } else {
          ctx.save();
          ctx.strokeStyle = ACCENT;
          ctx.lineWidth = Math.max(2, shapeStrokeWidth) / v.zoom * 0.8;
          ctx.setLineDash([8 / v.zoom, 6 / v.zoom]);
          ctx.beginPath();
          ctx.moveTo(dg.startAnchor.x, dg.startAnchor.y);
          ctx.lineTo(dg.ex!, dg.ey!);
          ctx.stroke();
          ctx.restore();
        }
      }
      const lineDraft = lineDraftRef.current;
      if (lineDraft) {
        const points = [...lineDraft.points, lineDraft.cursor];
        const preview = makeConnector(lineDraft.type, points);
        if (lineDraft.style) Object.assign(preview, lineDraft.style);
        drawObject(ctx, preview, []);
        ctx.save();
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = ACCENT;
        ctx.lineWidth = 1.5 / v.zoom;
        for (const p of points) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4 / v.zoom, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    ctx.restore();
    ctx.restore();

    if (laserRef.current.length) {
      const now = performance.now();
      laserRef.current = laserRef.current.filter((p) => now - p.time < 900);
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineWidth = 5;
      ctx.shadowColor = "#ff374f";
      ctx.shadowBlur = 12;
      ctx.strokeStyle = "#ff374f";
      for (let i = 1; i < laserRef.current.length; i++) {
        const a = laserRef.current[i - 1], b = laserRef.current[i];
        if (b.time - a.time > 120) continue;
        ctx.globalAlpha = Math.max(0, 1 - (now - b.time) / 900);
        ctx.beginPath();
        ctx.moveTo(v.x + a.x * v.zoom, v.y + a.y * v.zoom);
        ctx.lineTo(v.x + b.x * v.zoom, v.y + b.y * v.zoom);
        ctx.stroke();
      }
      ctx.restore();
      if (laserRef.current.length) window.setTimeout(scheduleRender, 60);
    }
    const page = rectScreen({ x: 0, y: 0, w: d.width, h: d.height });
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 1;
    if (mode !== "whiteboard") ctx.strokeRect(Math.round(page.x) + 0.5, Math.round(page.y) + 0.5, Math.round(page.w), Math.round(page.h));
    ctx.restore();

    // Hover outline and edge dots. Drag a dot to start a bound arrow, like Excalidraw.
    const hoveredId = hoverRef.current;
    if (!dragRef.current && hoveredId && mode !== "paint" && mode !== "photo" && mode !== "pixel") {
      const hov = d.objects.find((o) => o.id === hoveredId);
      if (hov) {
        const r = rectScreen(boundsOf(hov, d.objects));
        ctx.save();
        ctx.strokeStyle = "rgba(255,138,76,0.9)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(Math.round(r.x) + 0.5, Math.round(r.y) + 0.5, Math.max(1, Math.round(r.w)), Math.max(1, Math.round(r.h)));
        if (!["line", "arrow", "path"].includes(hov.type)) {
          for (const dot of objectHoverDots(hov)) {
            const p = S(dot.x, dot.y);
            ctx.beginPath();
            ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
            ctx.fillStyle = "#ffffff";
            ctx.fill();
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = ACCENT;
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    if (mode === "paint" && symmetry !== "off" && !focusMode) {
      ctx.save();
      ctx.strokeStyle = "rgba(255,138,76,0.35)";
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 6]);
      if (symmetry === "x" || symmetry === "xy") {
        const c = S(d.width / 2, 0);
        ctx.beginPath();
        ctx.moveTo(c.x, page.y);
        ctx.lineTo(c.x, page.y + page.h);
        ctx.stroke();
      }
      if (symmetry === "y" || symmetry === "xy") {
        const c = S(0, d.height / 2);
        ctx.beginPath();
        ctx.moveTo(page.x, c.y);
        ctx.lineTo(page.x + page.w, c.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    const dg = dragRef.current;
    if (mode === "paint" || mode === "photo") {
      const sel = selectionRef.current;
      if (sel && !(dg && dg.kind === "raster-marquee")) {
        ctx.save();
        ctx.translate(v.x, v.y);
        ctx.scale(v.zoom, v.zoom);
        ctx.lineWidth = 1 / v.zoom;
        ctx.strokeStyle = "rgba(17,24,39,0.9)";
        ctx.setLineDash([5 / v.zoom, 4 / v.zoom]);
        ctx.stroke(sel.path);
        ctx.lineDashOffset = 5 / v.zoom;
        ctx.strokeStyle = "rgba(255,255,255,0.95)";
        ctx.stroke(sel.path);
        ctx.restore();
      }
      if (dg && dg.kind === "raster-marquee") {
        const b = normalizeBox(dg.sx!, dg.sy!, dg.ex!, dg.ey!);
        const r = rectScreen(b);
        ctx.save();
        ctx.fillStyle = "rgba(255,138,76,0.08)";
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w, r.h);
        ctx.restore();
      }
      if (dg && dg.kind === "lasso" && dg.pathPoints && dg.pathPoints.length > 1) {
        ctx.save();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        const p0 = S(dg.pathPoints[0].x, dg.pathPoints[0].y);
        ctx.moveTo(p0.x, p0.y);
        for (let i = 1; i < dg.pathPoints.length; i++) {
          const p = S(dg.pathPoints[i].x, dg.pathPoints[i].y);
          ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    if (mode === "photo" && tool === "crop") {
      const cr = dg && dg.kind === "crop" ? clampBox(normalizeBox(dg.sx!, dg.sy!, dg.ex!, dg.ey!), d.width, d.height) : cropRect ? clampBox(cropRect, d.width, d.height) : null;
      if (cr) {
        const r = rectScreen(cr);
        ctx.save();
        ctx.fillStyle = "rgba(5,7,10,0.55)";
        ctx.beginPath();
        ctx.rect(page.x, page.y, page.w, page.h);
        ctx.rect(r.x, r.y, r.w, r.h);
        ctx.fill("evenodd");
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.2;
        ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w, r.h);
        ctx.strokeStyle = "rgba(255,255,255,0.4)";
        ctx.lineWidth = 1;
        for (let i = 1; i <= 2; i++) {
          ctx.beginPath();
          ctx.moveTo(r.x + (r.w * i) / 3, r.y);
          ctx.lineTo(r.x + (r.w * i) / 3, r.y + r.h);
          ctx.moveTo(r.x, r.y + (r.h * i) / 3);
          ctx.lineTo(r.x + r.w, r.y + (r.h * i) / 3);
          ctx.stroke();
        }
        ctx.fillStyle = "#ffffff";
        for (const [fx, fy] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
          ctx.beginPath();
          ctx.arc(r.x + fx * r.w, r.y + fy * r.h, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    if (dg && dg.kind === "vector-marquee") {
      const b = normalizeBox(dg.sx!, dg.sy!, dg.ex!, dg.ey!);
      const r = rectScreen(b);
      ctx.save();
      ctx.fillStyle = "rgba(255,138,76,0.08)";
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w, r.h);
      ctx.restore();
    }

    if (dg && dg.kind === "connector" && dg.snapId) {
      const target = d.objects.find((o) => o.id === dg.snapId);
      if (target) {
        const r = rectScreen(boundsOf(target, d.objects));
        ctx.save();
        ctx.strokeStyle = ACCENT;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(r.x - 3, r.y - 3, r.w + 6, r.h + 6);
        ctx.restore();
      }
    }

    if (mode !== "pixel" && mode !== "photo" && selectedIds.length > 0) {
      const selObjs = d.objects.filter((o) => selectedIds.includes(o.id));
      const box = selectionBounds(selObjs, d.objects);
      if (box) {
        const r = rectScreen(box);
        ctx.save();
        ctx.strokeStyle = ACCENT;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(r.x + 0.5, r.y + 0.5, Math.max(1, r.w), Math.max(1, r.h));
        if (tool === "select") {
          const line = selObjs.length === 1 && (selObjs[0].type === "line" || selObjs[0].type === "arrow") ? selObjs[0] : null;
          if (line) {
            const points = resolveConnector(line, d.objects);
            const handles = isElbow(line)
              ? [{ point: points[0], midpoint: false }, { point: points[points.length - 1], midpoint: false }, ...elbowHandles(points).map((h) => ({ point: h.point, midpoint: true }))]
              : connectorHandlePoints(points);
            for (const handle of handles) {
              const p = S(handle.point.x, handle.point.y);
              ctx.fillStyle = handle.midpoint ? "#ffcfad" : "#ffffff";
              ctx.strokeStyle = ACCENT;
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.arc(p.x, p.y, handle.midpoint ? 3.5 : 5, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            }
          } else {
          for (const hd of HANDLES) {
            const hx = r.x + hd.fx * r.w;
            const hy = r.y + hd.fy * r.h;
            ctx.fillStyle = "#ffffff";
            ctx.strokeStyle = ACCENT;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.roundRect(hx - 4, hy - 4, 8, 8, 1.5);
            ctx.fill();
            ctx.stroke();
          }
          }
          if (selObjs.length === 1 && !line) {
            const rx = r.x + r.w / 2;
            const ry = r.y - 26;
            ctx.strokeStyle = ACCENT;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(rx, r.y);
            ctx.lineTo(rx, ry);
            ctx.stroke();
            ctx.fillStyle = "#ffffff";
            ctx.strokeStyle = ACCENT;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(rx, ry, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          if (selObjs.length > 1) {
            ctx.fillStyle = "rgba(11,13,17,0.85)";
            const label = `${selObjs.length} objects`;
            ctx.font = "10px 'JetBrains Mono', monospace";
            const tw = ctx.measureText(label).width + 12;
            ctx.fillRect(r.x, r.y - 22, tw, 18);
            ctx.fillStyle = "#ffd0ae";
            ctx.fillText(label, r.x + 6, r.y - 9);
          }
        }
        ctx.restore();
      }
    }

    if (guidesRef.current.x !== undefined || guidesRef.current.y !== undefined) {
      ctx.save();
      ctx.strokeStyle = "#f472b6";
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      if (guidesRef.current.x !== undefined) {
        const x = S(guidesRef.current.x, 0).x;
        ctx.moveTo(x, 0); ctx.lineTo(x, ch);
      }
      if (guidesRef.current.y !== undefined) {
        const y = S(0, guidesRef.current.y).y;
        ctx.moveTo(0, y); ctx.lineTo(cw, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    if (tool === "pen" && mode === "vector" && penCount > 0) {
      ctx.save();
      ctx.font = "10px 'JetBrains Mono', monospace";
      const text = `${penCount} points · Enter to finish · click first point to close · Esc to cancel`;
      const tw = ctx.measureText(text).width + 20;
      const bx = Math.max(8, (cw - tw) / 2);
      ctx.fillStyle = "rgba(11,13,17,0.85)";
      ctx.beginPath();
      ctx.roundRect(bx, ch - 38, tw, 24, 8);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.fillText(text, bx + 10, ch - 22);
      ctx.restore();
    }

    if (showRulers) drawRulers(cw, ch);
  }

  function localPoint(e: { clientX: number; clientY: number }) {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function docPoint(e: { clientX: number; clientY: number }) {
    const lp = localPoint(e);
    const v = viewRef.current;
    return { x: (lp.x - v.x) / v.zoom, y: (lp.y - v.y) / v.zoom };
  }

  function handleAtScreen(sx: number, sy: number): string | null {
    if (selectedIdsRef.current.length === 0) return null;
    const d = docRef.current!;
    const sel = d.objects.filter((o) => selectedIdsRef.current.includes(o.id));
    const box = selectionBounds(sel, d.objects);
    if (!box) return null;
    const v = viewRef.current;
    const x = v.x + box.x * v.zoom;
    const y = v.y + box.y * v.zoom;
    const w = box.w * v.zoom;
    const h = box.h * v.zoom;
    for (const hd of HANDLES) {
      const hx = x + hd.fx * w;
      const hy = y + hd.fy * h;
      if (Math.abs(sx - hx) <= 8 && Math.abs(sy - hy) <= 8) return hd.id;
    }
    if (sel.length === 1) {
      const rx = x + w / 2;
      const ry = y - 26;
      if (Math.hypot(sx - rx, sy - ry) <= 9) return "rot";
    }
    return null;
  }

  function startVectorDrag(ids: string[], pt: { x: number; y: number }) {
    const d = docRef.current!;
    if (modeRef.current === "whiteboard") {
      const frames = d.objects.filter((o) => ids.includes(o.id) && o.type === "frame");
      const contained = d.objects.filter((o) => !o.locked && frames.some((frame) => {
        if (o.id === frame.id || o.type === "frame") return false;
        const b = boundsOf(o, d.objects);
        return b.x >= frame.x && b.y >= frame.y && b.x + b.w <= frame.x + frame.w && b.y + b.h <= frame.y + frame.h;
      }));
      ids = Array.from(new Set([...ids, ...contained.map((o) => o.id)]));
    }
    const startPos: Record<string, { x: number; y: number }> = {};
    const startLines: Record<string, VecObject> = {};
    for (const id of ids) {
      const o = d.objects.find((v) => v.id === id);
      if (o) {
        startPos[id] = { x: o.x, y: o.y };
        if (o.type === "line" || o.type === "arrow") {
          const e = resolveEndpoints(o, d.objects);
          startLines[id] = { ...o, x: e.x1, y: e.y1, w: e.x2 - e.x1, h: e.y2 - e.y1 };
        }
      }
    }
    const startBox = selectionBounds(d.objects.filter((o) => ids.includes(o.id)), d.objects) ?? undefined;
    dragRef.current = { kind: "vector-drag", sx: pt.x, sy: pt.y, beforeObjects: JSON.stringify(d.objects), startPos, startLines, startIds: ids, startBox, snap };
  }

  function connectorHandlePoints(points: Point[]) {
    const handles: { point: Point; index: number; midpoint: boolean }[] = [];
    points.forEach((point, index) => {
      handles.push({ point, index, midpoint: false });
      const next = points[index + 1];
      if (next) handles.push({ point: { x: (point.x + next.x) / 2, y: (point.y + next.y) / 2 }, index: index + 1, midpoint: true });
    });
    return handles;
  }

  function isElbow(obj: VecObject) {
    return obj.route === "elbow" || ((obj.route === "horizontal" || obj.route === "vertical") && !obj.bends?.length);
  }

  function elbowHandles(points: Point[]) {
    const internal = points.length > 3;
    return points.slice(internal ? 1 : 0, internal ? -2 : -1).map((a, i) => {
      const b = points[i + (internal ? 2 : 1)];
      return { a, b, point: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
    });
  }

  function startConnectorHandle(pt: Point, alt: boolean): boolean {
    const d = docRef.current!;
    const selected = selectedIdsRef.current;
    const obj = selected.length === 1 ? d.objects.find((o) => o.id === selected[0]) : undefined;
    if (!obj || obj.locked || (obj.type !== "line" && obj.type !== "arrow")) return false;
    const points = resolveConnector(obj, d.objects);
    if (isElbow(obj)) {
      const tolerance = 9 / viewRef.current.zoom;
      const endpoint = [0, points.length - 1].find((i) => Math.hypot(points[i].x - pt.x, points[i].y - pt.y) <= tolerance);
      const segment = elbowHandles(points).find((h) => Math.hypot(h.point.x - pt.x, h.point.y - pt.y) <= tolerance);
      if (endpoint == null && !segment) return false;
      dragRef.current = { kind: "connector-handle", connectorId: obj.id, connectorIndex: endpoint,
        elbowSegment: endpoint == null && segment ? { a: { ...segment.a }, b: { ...segment.b } } : undefined,
        connectorPoints: points.map((p) => ({ ...p })), beforeObjects: JSON.stringify(d.objects), moved: false, sx: pt.x, sy: pt.y };
      return true;
    }
    const hit = connectorHandlePoints(points).find((h) => Math.hypot(h.point.x - pt.x, h.point.y - pt.y) <= 9 / viewRef.current.zoom);
    if (!hit) return false;
    if (alt && !hit.midpoint && hit.index > 0 && hit.index < points.length - 1) {
      const next = points.filter((_, i) => i !== hit.index);
      mutateObjects("Remove line point", () => {
        obj.route = "straight";
        obj.bends = encodeBends(next[0], next[next.length - 1], next.slice(1, -1));
      });
      scheduleRender();
      return true;
    }
    const next = points.map((p) => ({ ...p }));
    if (hit.midpoint) next.splice(hit.index, 0, hit.point);
    dragRef.current = {
      kind: "connector-handle", connectorId: obj.id, connectorIndex: hit.index,
      connectorPoints: next, beforeObjects: JSON.stringify(d.objects), moved: false, sx: pt.x, sy: pt.y,
    };
    return true;
  }

  function writeConnectorPoints(obj: VecObject, points: Point[]) {
    const a = points[0], b = points[points.length - 1];
    obj.x = a.x; obj.y = a.y; obj.w = b.x - a.x; obj.h = b.y - a.y;
    obj.route = obj.route === "curved" ? "curved" : "straight";
    obj.bends = encodeBends(a, b, points.slice(1, -1));
  }

  function reverseConnector(obj: VecObject) {
    mutateObjects("Reverse line direction", () => {
      const points = resolveConnector(obj, docRef.current!.objects).reverse();
      const elbow = isElbow(obj);
      [obj.startId, obj.endId] = [obj.endId, obj.startId];
      [obj.startNorm, obj.endNorm] = [obj.endNorm, obj.startNorm];
      if (elbow) {
        const a = points[0], b = points[points.length - 1];
        obj.x = a.x; obj.y = a.y; obj.w = b.x - a.x; obj.h = b.y - a.y;
        if (obj.elbowFixed) [obj.elbowFixed.a, obj.elbowFixed.b] = [obj.elbowFixed.b, obj.elbowFixed.a];
      } else writeConnectorPoints(obj, points);
    });
    scheduleRender();
  }

  function continueConnector(obj: VecObject) {
    const points = resolveConnector(obj, docRef.current!.objects);
    const end = points[points.length - 1];
    const type = obj.type === "line" ? "line" : "arrow";
    lineDraftRef.current = {
      type, points: [{ ...end }], cursor: { ...end }, startId: obj.endId ?? undefined, startNorm: obj.endNorm,
      style: { stroke: obj.stroke, strokeWidth: obj.strokeWidth, lineStyle: obj.lineStyle, dashed: obj.dashed, endHead: obj.endHead },
    };
    setSelectedIds([]);
    setTool(type);
    if (window.innerWidth <= 860) setShowRight(false);
    bump();
    scheduleRender();
    toast("Click to add points. Enter finishes, Esc cancels.");
  }

  function finishCreation() {
    if (modeRef.current !== "whiteboard" || !toolLocked || toolRef.current === "select") setTool("select");
  }

  function startVectorHandleDrag(handle: string, pt: { x: number; y: number }) {
    const d = docRef.current!;
    const ids = selectedIdsRef.current;
    const sel = d.objects.filter((o) => ids.includes(o.id));
    const box = selectionBounds(sel, d.objects);
    if (!box) return;
    const startBoxes: Record<string, Box> = {};
    for (const o of sel) startBoxes[o.id] = boundsOf(o, d.objects);
    const first = sel[0];
    dragRef.current = {
      kind: handle === "rot" ? "vector-rotate" : "vector-resize",
      handle,
      sx: pt.x,
      sy: pt.y,
      startBox: box,
      startBoxes,
      startIds: ids,
      beforeObjects: JSON.stringify(d.objects),
      startRotation: first ? first.rotation : 0,
      startPointerAngle: Math.atan2(pt.y - (box.y + box.h / 2), pt.x - (box.x + box.w / 2)),
    };
  }

  function startStroke(pt: { x: number; y: number }, pressure: number, erase: boolean) {
    if (!canEditLayer()) return;
    const d = docRef.current!;
    const layer = activeLayer();
    const preset = erase ? ERASER_PRESET : (BRUSH_PRESETS.find((b) => b.id === brushId) ?? BRUSH_PRESETS[0]);
    const engine = new StrokeEngine({
      layer: layer.canvas,
      brush: preset,
      color: fg,
      size: brushSize,
      opacity: brushOpacity,
      symmetry,
      docW: d.width,
      docH: d.height,
      selection: selectionRef.current?.path ?? null,
      erase,
      pressureEnabled: pressureOn,
    });
    const before = cloneCanvas(layer.canvas);
    dragRef.current = { kind: "stroke", engine, layerId: layer.id, before };
    engine.begin(pt.x, pt.y, pressure);
    scheduleRender();
  }

  function startBlur(pt: { x: number; y: number }) {
    if (!canEditLayer()) return;
    const layer = activeLayer();
    const before = cloneCanvas(layer.canvas);
    const r = brushSize / 2;
    blurAt(layer.canvas, pt.x, pt.y, r, 0.45);
    dragRef.current = { kind: "blur", layerId: layer.id, before, bbox: { x: pt.x - r, y: pt.y - r, w: r * 2, h: r * 2 }, lastPx: pt.x, lastPy: pt.y };
    scheduleRender();
  }

  function fillAt(pt: { x: number; y: number }) {
    if (!canEditLayer()) return;
    const d = docRef.current!;
    if (pt.x < 0 || pt.y < 0 || pt.x >= d.width || pt.y >= d.height) return;
    const layer = activeLayer();
    const before = cloneCanvas(layer.canvas);
    const changed = floodFill(layer.canvas, pt.x, pt.y, fg, tolerance, selectionRef.current?.path ?? null);
    if (changed) {
      pushLayerPatch("Paint bucket", layer.id, before, { x: 0, y: 0, w: d.width, h: d.height });
      bump();
      scheduleRender();
    }
  }

  function drawGradientOnLayer(layer: PaintLayer, sx: number, sy: number, ex: number, ey: number) {
    const d = docRef.current!;
    const ctx = ctx2d(layer.canvas);
    ctx.save();
    if (selectionRef.current) ctx.clip(selectionRef.current.path);
    const g = gradientType === "radial"
      ? ctx.createRadialGradient(sx, sy, 0, sx, sy, Math.max(1, Math.hypot(ex - sx, ey - sy)))
      : ctx.createLinearGradient(sx, sy, ex, ey);
    g.addColorStop(0, fg);
    g.addColorStop(1, bgColor);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, d.width, d.height);
    ctx.restore();
  }

  function startPaintShape(pt: { x: number; y: number }, shift: boolean) {
    if (!canEditLayer()) return;
    const d = docRef.current!;
    // Clamp the drag start into the document so out-of-canvas presses still anchor the shape on the artboard.
    const sx = clamp(pt.x, 0, d.width);
    const sy = clamp(pt.y, 0, d.height);
    dragRef.current = { kind: "paint-shape", sx, sy, ex: sx, ey: sy, shift, objType: shapeKind, layerId: activeLayer().id, before: cloneCanvas(activeLayer().canvas) };
  }

  function startObjectCreate(pt: { x: number; y: number }, shift: boolean, objType: ObjectType, isPanel: boolean) {
    dragRef.current = { kind: "object-create", sx: pt.x, sy: pt.y, ex: pt.x, ey: pt.y, shift, objType, isPanel, beforeObjects: JSON.stringify(docRef.current!.objects) };
  }

  function startRasterMarquee(pt: { x: number; y: number }) {
    setRasterSelection(null);
    dragRef.current = { kind: "raster-marquee", sx: pt.x, sy: pt.y, ex: pt.x, ey: pt.y };
  }

  function startVectorMarquee(pt: { x: number; y: number }, shift: boolean) {
    dragRef.current = { kind: "vector-marquee", sx: pt.x, sy: pt.y, ex: pt.x, ey: pt.y, shift };
  }

  function startRasterMove(pt: { x: number; y: number }) {
    if (!canEditLayer()) return;
    const layer = activeLayer();
    const sel = selectionRef.current;
    if (!sel) return;
    const before = cloneCanvas(layer.canvas);
    const fb = sel.bounds;
    const floatCanvas = makeCanvas(fb.w, fb.h);
    const fc = ctx2d(floatCanvas);
    fc.save();
    fc.translate(-fb.x, -fb.y);
    fc.clip(sel.path);
    fc.drawImage(layer.canvas, 0, 0);
    fc.restore();
    const lctx = ctx2d(layer.canvas);
    lctx.save();
    lctx.globalCompositeOperation = "destination-out";
    lctx.fill(sel.path);
    lctx.restore();
    dragRef.current = { kind: "raster-move", sx: pt.x, sy: pt.y, layerId: layer.id, before, float: { canvas: floatCanvas, x: fb.x, y: fb.y }, selBounds: fb, moved: false, dx: 0, dy: 0 };
    scheduleRender();
  }

  function placeSticky(pt: { x: number; y: number }) {
    const d = docRef.current!;
    if (mode === "comic") {
      startObjectCreate(pt, false, "sticky", false);
      return;
    }
    const before = JSON.stringify(d.objects);
    const w = 190;
    const h = 130;
    let x = pt.x - w / 2;
    let y = pt.y - h / 2;
    if (snap) {
      x = Math.round(x / GRID) * GRID;
      y = Math.round(y / GRID) * GRID;
    }
    if (mode !== "whiteboard") {
      x = clamp(x, 0, Math.max(0, d.width - w));
      y = clamp(y, 0, Math.max(0, d.height - h));
    }
    const obj = defaultObject("sticky", { id: uid("obj"), x, y, w, h, fill: stickyColor, text: "New note", name: "Note" });
    d.objects.push(obj);
    pushObjectsHistory("Add sticky note", before, JSON.stringify(d.objects));
    setSelectedIds([obj.id]);
    finishCreation();
    bump();
    scheduleRender();
  }

  function eraseObjectAt(pt: { x: number; y: number }) {
    const d = docRef.current!;
    const hit = hitTopObject(d.objects, pt, 6 / viewRef.current.zoom);
    if (!hit) return;
    mutateObjects("Erase object", (objects) => {
      detachRemovedBindings(objects, [hit.id]);
      const idx = objects.findIndex((o) => o.id === hit.id);
      if (idx >= 0) objects.splice(idx, 1);
    });
    setSelectedIds((prev) => prev.filter((id) => id !== hit.id));
    bump();
    scheduleRender();
  }

  function objectHoverDots(obj: VecObject) {
    return [{ x: 0.5, y: 0 }, { x: 1, y: 0.5 }, { x: 0.5, y: 1 }, { x: 0, y: 0.5 }]
      .map((norm) => ({ ...anchorPoint(obj, norm), norm }));
  }

  function normOnBorder(obj: VecObject, pt: { x: number; y: number }) {
    return anchorFromPoint(obj, pt);
  }

  function hoverDotAt(pt: { x: number; y: number }) {
    const hovered = hoverRef.current ? docRef.current!.objects.find((o) => o.id === hoverRef.current) : null;
    if (!hovered) return null;
    const tol = 10 / viewRef.current.zoom;
    for (const dot of objectHoverDots(hovered)) {
      if (Math.hypot(pt.x - dot.x, pt.y - dot.y) <= tol) return { obj: hovered, ...dot };
    }
    return null;
  }

  function connectorTarget(pt: Point, exclude?: string) {
    const shapes = docRef.current!.objects.filter((o) => o.id !== exclude && o.type !== "line" && o.type !== "arrow" && o.type !== "path" && o.type !== "frame");
    const hit = hitTopObject(shapes, pt, 14 / viewRef.current.zoom);
    return hit ? { obj: hit, ...normOnBorder(hit, pt) } : null;
  }

  function startConnector(pt: Point, type: "line" | "arrow" = "arrow", route?: ConnectorRoute) {
    const d = docRef.current!;
    const hit = connectorTarget(pt);
    if (hit) {
      dragRef.current = { kind: "connector", connectorType: type, sx: hit.point.x, sy: hit.point.y, ex: hit.point.x, ey: hit.point.y, startAnchor: { id: hit.obj.id, x: hit.point.x, y: hit.point.y }, startNorm: hit.norm, snapId: null, beforeObjects: JSON.stringify(d.objects) };
    } else {
      dragRef.current = { kind: "connector", connectorType: type, sx: pt.x, sy: pt.y, ex: pt.x, ey: pt.y, startAnchor: { x: pt.x, y: pt.y }, snapId: null, beforeObjects: JSON.stringify(d.objects) };
    }
    if (dragRef.current) dragRef.current.connectorRoute = route;
    scheduleRender();
  }

  function startConnectorFromDot(dot: { obj: VecObject; x: number; y: number; norm: { x: number; y: number } }) {
    const d = docRef.current!;
    dragRef.current = { kind: "connector", sx: dot.x, sy: dot.y, ex: dot.x, ey: dot.y, startAnchor: { id: dot.obj.id, x: dot.x, y: dot.y }, startNorm: dot.norm, snapId: null, beforeObjects: JSON.stringify(d.objects) };
    scheduleRender();
  }

  function makeConnector(type: "line" | "arrow", points: Point[], startId?: string, startNorm?: Point, endId?: string, endNorm?: Point): VecObject {
    const start = points[0], end = points[points.length - 1];
    return defaultObject(type, {
      id: uid("obj"), x: start.x, y: start.y, w: end.x - start.x, h: end.y - start.y,
      fill: "none", stroke: fg, strokeWidth: Math.max(2, shapeStrokeWidth),
      startId: startId ?? null, endId: endId ?? null, startNorm, endNorm,
      bends: encodeBends(start, end, points.slice(1, -1)),
    });
  }

  function finishLineDraft(includeCursor = true) {
    const draft = lineDraftRef.current;
    if (!draft) return;
    lineDraftRef.current = null;
    const points = [...draft.points];
    const last = points[points.length - 1];
    if (includeCursor && Math.hypot(draft.cursor.x - last.x, draft.cursor.y - last.y) > 2 / viewRef.current.zoom) points.push(draft.cursor);
    if (points.length > 1 && Math.hypot(points[0].x - points[points.length - 1].x, points[0].y - points[points.length - 1].y) > 0.01) {
      const d = docRef.current!;
      const before = JSON.stringify(d.objects);
      const obj = makeConnector(draft.type, points, draft.startId, draft.startNorm, includeCursor ? draft.endId : undefined, includeCursor ? draft.endNorm : undefined);
      if (draft.style) Object.assign(obj, draft.style);
      d.objects.push(obj);
      pushObjectsHistory("Add " + draft.type, before, JSON.stringify(d.objects));
      setSelectedIds([obj.id]);
      finishCreation();
    }
    bump();
    scheduleRender();
  }

  function updateLineDraft(pt: Point, shift: boolean, alt: boolean) {
    const draft = lineDraftRef.current;
    if (!draft) return;
    const last = draft.points[draft.points.length - 1];
    const constrained = constrainPoint("line", last.x, last.y, pt.x, pt.y, shift);
    const hit = alt ? null : connectorTarget({ x: constrained.ex, y: constrained.ey }, draft.startId);
    draft.cursor = hit?.point ?? { x: constrained.ex, y: constrained.ey };
    draft.endId = hit?.obj.id;
    draft.endNorm = hit?.norm;
    scheduleRender();
  }

  function startFreehand(pt: { x: number; y: number }) {
    dragRef.current = { kind: "freehand", sx: pt.x, sy: pt.y, ex: pt.x, ey: pt.y, pathPoints: [pt], beforeObjects: JSON.stringify(docRef.current!.objects) };
    scheduleRender();
  }

  function startTextAt(pt: { x: number; y: number }) {
    const d = docRef.current!;
    const before = JSON.stringify(d.objects);
    const obj = defaultObject("text", { id: uid("obj"), x: pt.x, y: pt.y, w: 240, h: 52, fontSize: 36, fontFamily: "Manrope", text: "", textColor: fg });
    d.objects.push(obj);
    setSelectedIds([obj.id]);
    openTextEdit(obj, true, before);
    bump();
    scheduleRender();
  }

  function openTextEdit(obj: VecObject, isNew: boolean, before: string) {
    if (obj.type === "line" || obj.type === "arrow") {
      obj.textColor ??= obj.stroke;
      obj.labelBackground ??= docRef.current!.bg === "transparent" ? "#ffffff" : docRef.current!.bg;
    }
    updateTextEdit({ id: obj.id, value: obj.text ?? "", before, isNew, fixedBox: obj.type !== "text" });
  }

  function commitTextEdit(cancel: boolean) {
    const te = textEditRef.current;
    if (!te) return;
    updateTextEdit(null);
    const d = docRef.current!;
    const obj = d.objects.find((o) => o.id === te.id);
    if (!obj || cancel) {
      d.objects = JSON.parse(te.before) as VecObject[];
      afterHistory();
      return;
    }
    if (te.fixedBox) {
      obj.text = te.value;
      if (obj.type === "sticky" && te.value.trim() !== "") {
        const scratch = makeCanvas(2, 2).getContext("2d");
        if (scratch) {
          const fs = obj.fontSize ?? 18;
          scratch.font = fontString({ fontSize: fs, fontFamily: obj.fontFamily, bold: obj.bold, italic: obj.italic });
          const lines = wrapText(scratch, te.value, Math.max(20, obj.w - 28));
          obj.h = Math.max(70, Math.round(lines.length * fs * 1.28 + 30));
        }
      }
    } else {
      obj.text = te.value;
      if (te.value.trim() !== "") autoSizeTextObject(obj);
    }
    if (te.isNew && te.value.trim() === "") {
      d.objects = JSON.parse(te.before) as VecObject[];
      afterHistory();
      return;
    }
    if (te.isNew) finishCreation();
    setSelectedIds([obj.id]);
    pushObjectsHistory(te.isNew ? "Add text" : "Edit text", te.before, JSON.stringify(d.objects));
    bump();
    scheduleRender();
  }

  function penPointerDown(pt: { x: number; y: number }) {
    const pen = penRef.current;
    if (!pen) {
      penRef.current = { points: [{ x: pt.x, y: pt.y, inX: 0, inY: 0, outX: 0, outY: 0 }] };
      setPenCount(1);
      dragRef.current = { kind: "pen-drag", nodeIndex: 0 };
      scheduleRender();
      return;
    }
    if (pen.points.length >= 3) {
      const first = pen.points[0];
      if (Math.hypot(pt.x - first.x, pt.y - first.y) <= 12 / viewRef.current.zoom) {
        finishPen(true);
        return;
      }
    }
    pen.points.push({ x: pt.x, y: pt.y, inX: 0, inY: 0, outX: 0, outY: 0 });
    setPenCount(pen.points.length);
    dragRef.current = { kind: "pen-drag", nodeIndex: pen.points.length - 1 };
    scheduleRender();
  }

  function finishPen(closed: boolean) {
    const pen = penRef.current;
    penRef.current = null;
    setPenCount(0);
    if (dragRef.current && dragRef.current.kind === "pen-drag") dragRef.current = null;
    if (!pen) {
      scheduleRender();
      return;
    }
    const pts = pen.points.filter((p, i) => i === 0 || Math.hypot(p.x - pen.points[i - 1].x, p.y - pen.points[i - 1].y) > 0.5);
    if (pts.length < 2) {
      scheduleRender();
      return;
    }
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const p of pts) {
      const handles = [[p.x, p.y], [p.x + p.inX, p.y + p.inY], [p.x + p.outX, p.y + p.outY]];
      for (const [px, py] of handles) {
        minX = Math.min(minX, px);
        minY = Math.min(minY, py);
        maxX = Math.max(maxX, px);
        maxY = Math.max(maxY, py);
      }
    }
    const w = Math.max(1, maxX - minX);
    const h = Math.max(1, maxY - minY);
    const nodes: BezierNode[] = pts.map((p) => ({ x: (p.x - minX) / w, y: (p.y - minY) / h, inX: p.inX / w, inY: p.inY / h, outX: p.outX / w, outY: p.outY / h }));
    const d = docRef.current!;
    const before = JSON.stringify(d.objects);
    const obj = defaultObject("path", { id: uid("obj"), x: minX, y: minY, w, h, nodes, closed, fill: closed && shapeFill === "fill" ? fg : "none", stroke: fg, strokeWidth: shapeStrokeWidth });
    d.objects.push(obj);
    pushObjectsHistory(closed ? "Pen path (closed)" : "Pen path", before, JSON.stringify(d.objects));
    setSelectedIds([obj.id]);
    setTool("select");
    bump();
    scheduleRender();
  }

  function cancelPen() {
    penRef.current = null;
    setPenCount(0);
    if (dragRef.current && dragRef.current.kind === "pen-drag") dragRef.current = null;
    scheduleRender();
  }

  function pixelPointerDown(pt: { x: number; y: number }) {
    const d = docRef.current!;
    const frame = d.pixelFrames[d.activeFrame];
    if (!frame) return;
    const px = Math.floor(pt.x);
    const py = Math.floor(pt.y);
    if (px < 0 || py < 0 || px >= d.width || py >= d.height) return;
    if (tool === "picker") {
      pickPixelColor(px, py);
      return;
    }
    if (tool === "pixel-fill") {
      const before = cloneCanvas(frame);
      const changed = floodFill(frame, px, py, fg, tolerance);
      if (changed) {
        pushFramePatch("Pixel fill", d.activeFrame, before, { x: 0, y: 0, w: d.width, h: d.height });
        bump();
        scheduleRender();
      }
      return;
    }
    if (tool === "pencil" || tool === "pixel-eraser") {
      const before = cloneCanvas(frame);
      const erase = tool === "pixel-eraser";
      drawPixelAt(frame, px, py, erase);
      dragRef.current = { kind: "pixel-freehand", before, frameIndex: d.activeFrame, lastPx: px, lastPy: py, erase };
      scheduleRender();
      return;
    }
    if (tool === "pixel-line" || tool === "pixel-rect" || tool === "pixel-ellipse") {
      dragRef.current = { kind: "pixel-shape", sx: px, sy: py, ex: px, ey: py, shapeTool: tool, before: cloneCanvas(frame), frameIndex: d.activeFrame };
    }
  }

  function copyRaster(): boolean {
    const sel = selectionRef.current;
    const layer = activeLayer();
    if (!sel || !layer) return false;
    const fb = sel.bounds;
    const canvas = makeCanvas(fb.w, fb.h);
    const ctx = ctx2d(canvas);
    ctx.save();
    ctx.translate(-fb.x, -fb.y);
    ctx.clip(sel.path);
    ctx.drawImage(layer.canvas, 0, 0);
    ctx.restore();
    clipboardRef.current = { canvas, x: fb.x, y: fb.y };
    objectClipboardRef.current = null;
    return true;
  }

  function cutRaster(): boolean {
    if (!canEditLayer()) return false;
    const sel = selectionRef.current;
    if (!sel || !copyRaster()) return false;
    const layer = activeLayer();
    const before = cloneCanvas(layer.canvas);
    const ctx = ctx2d(layer.canvas);
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    ctx.fill(sel.path);
    ctx.restore();
    pushLayerPatch("Cut", layer.id, before, sel.bounds);
    bump();
    scheduleRender();
    return true;
  }

  function clearSelectedPixels() {
    if (!canEditLayer()) return;
    const sel = selectionRef.current;
    if (!sel) return;
    const layer = activeLayer();
    const before = cloneCanvas(layer.canvas);
    const ctx = ctx2d(layer.canvas);
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    ctx.fill(sel.path);
    ctx.restore();
    pushLayerPatch("Clear selection", layer.id, before, sel.bounds);
    bump();
    scheduleRender();
  }

  function fillSelectedPixels() {
    if (!canEditLayer()) return;
    const sel = selectionRef.current;
    if (!sel) return;
    const layer = activeLayer();
    const before = cloneCanvas(layer.canvas);
    const ctx = ctx2d(layer.canvas);
    ctx.save();
    ctx.clip(sel.path);
    ctx.fillStyle = fg;
    ctx.fillRect(sel.bounds.x, sel.bounds.y, sel.bounds.w, sel.bounds.h);
    ctx.restore();
    pushLayerPatch("Fill selection", layer.id, before, sel.bounds);
    bump();
    scheduleRender();
  }

  function pasteRasterLayer() {
    const clip = clipboardRef.current;
    if (!clip) return;
    const d = docRef.current!;
    const before = captureSnapshot();
    const layer = makeLayer("Pasted", d.width, d.height);
    ctx2d(layer.canvas).drawImage(clip.canvas, clip.x, clip.y);
    const idx = d.layers.findIndex((l) => l.id === d.activeLayerId);
    d.layers.splice(idx >= 0 ? idx + 1 : d.layers.length, 0, layer);
    d.activeLayerId = layer.id;
    const after = captureSnapshot();
    historyRef.current.push({ label: "Paste", undo: () => restoreSnapshot(before), redo: () => restoreSnapshot(after) });
    coalesceRef.current = null;
    layerCoalesceRef.current = null;
    setHistTick((t) => t + 1);
    afterHistory();
    toast("Pasted on a new layer.");
  }

  function pasteObjectsClone() {
    if (!objectClipboardRef.current) return;
    let items: VecObject[] = [];
    try {
      items = JSON.parse(objectClipboardRef.current) as VecObject[];
    } catch {
      return;
    }
    if (items.length === 0) return;
    let newIds: string[] = [];
    mutateObjects("Paste objects", (objects) => {
      const copies = cloneBoardObjects(items, objects);
      newIds = copies.map((o) => o.id);
      objects.push(...copies);
    });
    setSelectedIds(newIds);
    bump();
  }

  function copySelection() {
    const m = modeRef.current;
    if ((m === "paint" || m === "photo") && selectionRef.current && copyRaster()) {
      toast("Selection copied.");
      return;
    }
    const picked = docRef.current!.objects.filter((o) => selectedIdsRef.current.includes(o.id));
    if (picked.length > 0) {
      objectClipboardRef.current = JSON.stringify(picked);
      clipboardRef.current = null;
      toast(`${picked.length} object${picked.length === 1 ? "" : "s"} copied.`);
    }
  }

  function cutSelection() {
    const m = modeRef.current;
    if ((m === "paint" || m === "photo") && selectionRef.current) {
      if (cutRaster()) toast("Selection cut.");
      return;
    }
    const ids = selectedIdsRef.current;
    if (ids.length === 0) return;
    copySelection();
    deleteObjects(ids);
  }

  function pasteInternal() {
    if (objectClipboardRef.current) pasteObjectsClone();
    else if (clipboardRef.current) pasteRasterLayer();
  }

  function deselectAll() {
    setRasterSelection(null);
    setSelectedIds([]);
    bump();
  }

  function selectAllRaster() {
    const d = docRef.current!;
    const path = new Path2D();
    path.rect(0, 0, d.width, d.height);
    setRasterSelection({ path, bounds: { x: 0, y: 0, w: d.width, h: d.height } });
    bump();
  }

  function deleteObjects(ids: string[]) {
    if (ids.length === 0) return;
    mutateObjects("Delete object", (objects) => {
      detachRemovedBindings(objects, ids);
      for (let i = objects.length - 1; i >= 0; i--) if (ids.includes(objects[i].id)) objects.splice(i, 1);
    });
    setSelectedIds([]);
    bump();
    scheduleRender();
  }

  function detachRemovedBindings(objects: VecObject[], ids: string[]) {
    for (const obj of objects) {
      if (obj.type !== "line" && obj.type !== "arrow") continue;
      if (!ids.includes(obj.startId ?? "") && !ids.includes(obj.endId ?? "")) continue;
      const e = resolveEndpoints(obj, objects);
      obj.x = e.x1; obj.y = e.y1; obj.w = e.x2 - e.x1; obj.h = e.y2 - e.y1;
      if (ids.includes(obj.startId ?? "")) { obj.startId = null; obj.startNorm = undefined; }
      if (ids.includes(obj.endId ?? "")) { obj.endId = null; obj.endNorm = undefined; }
    }
  }

  function deleteSelection() {
    if (selectedIdsRef.current.length > 0) {
      deleteObjects(selectedIdsRef.current);
      return;
    }
    const m = modeRef.current;
    if ((m === "paint" || m === "photo") && selectionRef.current) {
      clearSelectedPixels();
    }
  }

  function duplicateObjects() {
    const ids = selectedIdsRef.current;
    if (ids.length === 0) return;
    let newIds: string[] = [];
    mutateObjects("Duplicate", (objects) => {
      const copies = cloneBoardObjects(objects.filter((o) => ids.includes(o.id)), objects);
      newIds = copies.map((o) => o.id);
      objects.push(...copies);
    });
    setSelectedIds(newIds);
    bump();
    scheduleRender();
  }

  function cloneBoardObjects(items: VecObject[], all: VecObject[]): VecObject[] {
    const ids = new Map(items.map((o) => [o.id, uid("obj")]));
    const groups = new Map<string, string>();
    return items.map((o) => {
      const copy = structuredClone(o);
      copy.id = ids.get(o.id)!;
      if (o.groupId) {
        if (!groups.has(o.groupId)) groups.set(o.groupId, uid("group"));
        copy.groupId = groups.get(o.groupId);
      }
      if (o.type === "line" || o.type === "arrow") {
        const e = resolveEndpoints(o, all);
        copy.x = e.x1; copy.y = e.y1; copy.w = e.x2 - e.x1; copy.h = e.y2 - e.y1;
        copy.startId = o.startId ? ids.get(o.startId) ?? null : null;
        copy.endId = o.endId ? ids.get(o.endId) ?? null : null;
      }
      copy.x += 16; copy.y += 16;
      if (copy.elbowFixed) for (const p of [copy.elbowFixed.a, copy.elbowFixed.b]) { p.x += 16; p.y += 16; }
      return copy;
    });
  }

  function groupSelection(ungroup = false) {
    const ids = selectedIdsRef.current;
    if (!ids.length || (!ungroup && ids.length < 2)) return;
    const groupId = uid("group");
    mutateObjects(ungroup ? "Ungroup objects" : "Group objects", (objects) => {
      for (const o of objects) if (ids.includes(o.id)) o.groupId = ungroup ? undefined : groupId;
    });
    scheduleRender();
  }

  function groupMembers(obj: VecObject, individual = false): string[] {
    if (!obj.groupId || individual) return [obj.id];
    return docRef.current!.objects.filter((o) => o.groupId === obj.groupId && !o.locked && o.visible !== false).map((o) => o.id);
  }

  function copyObjectStyle() {
    const obj = docRef.current!.objects.find((o) => selectedIdsRef.current.includes(o.id));
    if (!obj) return;
    const { fill, stroke, strokeWidth, opacity, radius, lineStyle, fillStyle, dashed, fontFamily, fontSize, bold, italic, textColor, startHead, endHead } = obj;
    styleClipboardRef.current = { fill, stroke, strokeWidth, opacity, radius, lineStyle, fillStyle, dashed, fontFamily, fontSize, bold, italic, textColor, startHead, endHead };
    setHasCopiedStyle(true);
    toast("Style copied.");
  }

  function pasteObjectStyle() {
    const style = styleClipboardRef.current;
    if (!style || !selectedIdsRef.current.length) return;
    updateSelectedObject(style, "pasteStyle", "Paste style");
    toast("Style applied.");
  }

  function lockSelection() {
    const ids = selectedIdsRef.current;
    if (!ids.length) return;
    mutateObjects("Lock objects", (objects) => {
      for (const obj of objects) if (ids.includes(obj.id)) obj.locked = true;
    });
    setSelectedIds([]);
    scheduleRender();
    toast("Objects locked. Unlock them in the Objects panel.");
  }

  function reorderObjects(kind: "front" | "back" | "forward" | "backward") {
    const ids = selectedIdsRef.current;
    if (ids.length === 0) return;
    mutateObjects("Arrange", (objects) => {
      const sel = new Set(ids);
      if (kind === "front") {
        const picked = objects.filter((o) => sel.has(o.id));
        const rest = objects.filter((o) => !sel.has(o.id));
        objects.length = 0;
        objects.push(...rest, ...picked);
        return;
      }
      if (kind === "back") {
        const picked = objects.filter((o) => sel.has(o.id));
        const rest = objects.filter((o) => !sel.has(o.id));
        objects.length = 0;
        objects.push(...picked, ...rest);
        return;
      }
      if (kind === "forward") {
        for (let i = objects.length - 2; i >= 0; i--) {
          if (sel.has(objects[i].id) && !sel.has(objects[i + 1].id)) {
            const t = objects[i];
            objects[i] = objects[i + 1];
            objects[i + 1] = t;
          }
        }
      } else {
        for (let i = 1; i < objects.length; i++) {
          if (sel.has(objects[i].id) && !sel.has(objects[i - 1].id)) {
            const t = objects[i];
            objects[i] = objects[i - 1];
            objects[i - 1] = t;
          }
        }
      }
    });
    bump();
    scheduleRender();
  }

  function alignSelection(mode2: "left" | "hcenter" | "right" | "top" | "vcenter" | "bottom") {
    const ids = selectedIdsRef.current;
    if (ids.length === 0) return;
    mutateObjects("Align", (objects) => {
      const sel = objects.filter((o) => ids.includes(o.id));
      if (sel.length === 0) return;
      const target = sel.length > 1 ? selectionBounds(sel, objects) : { x: 0, y: 0, w: docRef.current!.width, h: docRef.current!.height };
      if (!target) return;
      for (const o of sel) {
        const b = boundsOf(o, objects);
        const dx = mode2 === "left" ? target.x - b.x : mode2 === "hcenter" ? target.x + target.w / 2 - (b.x + b.w / 2) : mode2 === "right" ? target.x + target.w - (b.x + b.w) : 0;
        const dy = mode2 === "top" ? target.y - b.y : mode2 === "vcenter" ? target.y + target.h / 2 - (b.y + b.h / 2) : mode2 === "bottom" ? target.y + target.h - (b.y + b.h) : 0;
        o.x += dx;
        o.y += dy;
      }
    });
    bump();
    scheduleRender();
  }

  function distributeSelection(axis: "h" | "v") {
    const ids = selectedIdsRef.current;
    if (ids.length < 3) {
      toast("Select three or more objects to distribute.", "error");
      return;
    }
    mutateObjects("Distribute", (objects) => {
      const sel = objects.filter((o) => ids.includes(o.id)).map((o) => ({ o, b: boundsOf(o, objects) }));
      sel.sort((a, b) => (axis === "h" ? a.b.x + a.b.w / 2 - (b.b.x + b.b.w / 2) : a.b.y + a.b.h / 2 - (b.b.y + b.b.h / 2)));
      if (sel.length < 3) return;
      const first = sel[0].b;
      const last = sel[sel.length - 1].b;
      const start = axis === "h" ? first.x + first.w / 2 : first.y + first.h / 2;
      const end = axis === "h" ? last.x + last.w / 2 : last.y + last.h / 2;
      const step = (end - start) / (sel.length - 1);
      sel.forEach((item, i) => {
        if (i === 0 || i === sel.length - 1) return;
        const want = start + step * i;
        const cur = axis === "h" ? item.b.x + item.b.w / 2 : item.b.y + item.b.h / 2;
        if (axis === "h") item.o.x += want - cur;
        else item.o.y += want - cur;
      });
    });
    bump();
    scheduleRender();
  }

  function flipSelection(horizontal: boolean) {
    const ids = selectedIdsRef.current;
    if (ids.length === 0) return;
    mutateObjects(horizontal ? "Flip object horizontally" : "Flip object vertically", (objects) => {
      const sel = objects.filter((o) => ids.includes(o.id));
      const box = selectionBounds(sel, objects);
      if (!box) return;
      const linePoints = new Map(sel.filter((o) => o.type === "line" || o.type === "arrow").map((o) => [o.id, resolveConnector(o, objects)]));
      for (const o of sel) {
        const points = linePoints.get(o.id);
        if (points) {
          const reflected = points.map((p) => horizontal
            ? { x: 2 * box.x + box.w - p.x, y: p.y }
            : { x: p.x, y: 2 * box.y + box.h - p.y });
          writeConnectorPoints(o, reflected);
          if (!ids.includes(o.startId ?? "")) { o.startId = null; o.startNorm = undefined; }
          if (!ids.includes(o.endId ?? "")) { o.endId = null; o.endNorm = undefined; }
          continue;
        }
        const b = boundsOf(o, objects);
        if (horizontal) {
          const cx = b.x + b.w / 2;
          const ncx = box.x + box.w - (cx - box.x);
          o.x += ncx - cx;
        } else {
          const cy = b.y + b.h / 2;
          const ncy = box.y + box.h - (cy - box.y);
          o.y += ncy - cy;
        }
        o.rotation = -o.rotation;
        if (o.nodes) {
          for (const n of o.nodes) {
            if (horizontal) {
              n.x = 1 - n.x;
              n.inX = -n.inX;
              n.outX = -n.outX;
            } else {
              n.y = 1 - n.y;
              n.inY = -n.inY;
              n.outY = -n.outY;
            }
          }
        }
      }
      for (const o of objects) {
        for (const key of ["startNorm", "endNorm"] as const) {
          const target = key === "startNorm" ? o.startId : o.endId;
          const norm = o[key];
          if (target && ids.includes(target) && norm) {
            o[key] = horizontal ? { x: 1 - norm.x, y: norm.y } : { x: norm.x, y: 1 - norm.y };
          }
        }
      }
    });
    bump();
    scheduleRender();
  }

  function nudgeSelection(dx: number, dy: number) {
    const ids = selectedIdsRef.current;
    if (ids.length === 0) return;
    mutateObjects("Nudge", (objects) => {
      for (const o of objects) {
        if (!ids.includes(o.id)) continue;
        o.x += dx;
        o.y += dy;
      }
    }, `nudge-${ids.join(",")}`);
    scheduleRender();
  }

  function updateSelectedObject(patch: Partial<VecObject>, key: string, label = "Edit object") {
    const ids = selectedIdsRef.current;
    if (ids.length === 0) return;
    mutateObjects(label, (objects) => {
      for (const o of objects) if (ids.includes(o.id)) Object.assign(o, patch);
    }, `obj-${ids.join(",")}-${key}`);
    scheduleRender();
  }

  async function exportGif(settings: ExportSettings) {
    const d = docRef.current!;
    const scale = clamp(Math.round(settings.scale) || 1, 1, 8);
    const bg = settings.transparent && d.bg === "transparent" ? "transparent" : d.bg === "transparent" ? "#ffffff" : d.bg;
    const frames = d.pixelFrames.map((_, i) => composeDocument(d, { pixelMode: true, frameIndex: i, scale, background: bg }));
    const bytes = gifFromCanvases(frames, Math.max(2, Math.round(100 / Math.max(1, pixelFps))), true);
    const blob = new Blob([bytes.buffer as ArrayBuffer], { type: "image/gif" });
    downloadBlob(blob, "animation.gif");
    toast(`GIF exported (${frames.length} frame${frames.length === 1 ? "" : "s"}, ${fmtBytes(blob.size)}).`);
  }

  async function exportWebM(settings: ExportSettings) {
    const d = docRef.current!;
    const m = motionRef.current;
    if (typeof MediaRecorder === "undefined") throw new Error("This browser cannot record video.");
    const candidates = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
    const mime = candidates.find((item) => MediaRecorder.isTypeSupported(item));
    if (!mime) throw new Error("This browser cannot record WebM video.");
    const scale = clamp(settings.scale, 0.5, 2);
    const bg = d.bg === "transparent" ? "#ffffff" : d.bg;
    const canvas = composeDocument(d, { scale, background: bg, photo: settings.applyPhoto ? photoRef.current : null, motion: m, time: 0 });
    canvas.style.cssText = "position:fixed;left:-99999px;top:-99999px;width:2px;height:2px;";
    document.body.appendChild(canvas);
    let stream: MediaStream | undefined;
    let recorder: MediaRecorder | undefined;
    try {
      stream = canvas.captureStream(0);
      const track = stream.getVideoTracks()[0] as MediaStreamTrack & { requestFrame?: () => void };
      if (!track.requestFrame) {
        stream.getTracks().forEach((t) => t.stop());
        stream = canvas.captureStream(clamp(m.fps || 24, 6, 60));
      }
      const recordingTrack = stream.getVideoTracks()[0] as MediaStreamTrack & { requestFrame?: () => void };
      recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 });
      const activeRecorder = recorder;
      const chunks: BlobPart[] = [];
      let recordingError = false;
      const stopped = new Promise<void>((resolve) => {
        activeRecorder.onstop = () => resolve();
      });
      activeRecorder.onerror = () => { recordingError = true; };
      activeRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      activeRecorder.start();
      const fps = clamp(m.fps || 24, 6, 60);
      const total = Math.max(1, Math.ceil(m.duration * fps));
      const ctx = ctx2d(canvas);
      for (let i = 0; i < total; i++) {
        if (cancelExportRef.current) return;
        if (recordingError || activeRecorder.state === "inactive") throw new Error("Video recording stopped unexpectedly.");
        setExportProgress(Math.round((i / total) * 100));
        const frame = composeDocument(d, { scale, background: bg, photo: settings.applyPhoto ? photoRef.current : null, motion: m, time: i / fps });
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(frame, 0, 0);
        recordingTrack.requestFrame?.();
        await new Promise((resolve) => window.setTimeout(resolve, 1000 / fps));
      }
      await new Promise((resolve) => window.setTimeout(resolve, 140));
      if (activeRecorder.state !== "inactive") activeRecorder.stop();
      await stopped;
      if (recordingError) throw new Error("Video recording failed.");
      if (cancelExportRef.current) return;
      const blob = new Blob(chunks, { type: mime });
      if (blob.size === 0) throw new Error("The video recorder returned no data.");
      downloadBlob(blob, "animation.webm");
      toast(`WebM exported (${m.duration}s at ${fps} fps, ${fmtBytes(blob.size)}).`);
    } finally {
      if (recorder && recorder.state !== "inactive") recorder.stop();
      stream?.getTracks().forEach((track) => track.stop());
      canvas.remove();
    }
  }

  async function doExport(settings: ExportSettings) {
    const d = docRef.current!;
    try {
      if (settings.format === "json") {
        await saveProjectFile();
        return;
      }
      if (settings.format === "webm") {
        cancelExportRef.current = false;
        setExportProgress(0);
        try {
          await exportWebM(settings);
        } finally {
          setExportProgress(null);
        }
        return;
      }
      if (settings.format === "gif") {
        await exportGif(settings);
        return;
      }
      if (settings.format === "spritesheet") {
        const bg = settings.transparent && d.bg === "transparent" ? "transparent" : d.bg === "transparent" ? "#ffffff" : d.bg;
        const frames = d.pixelFrames.map((_, i) => composeDocument(d, { pixelMode: true, frameIndex: i, scale: settings.scale, background: bg }));
        const sheet = makeSpriteSheet(frames, 1, 0);
        const blob = await canvasToBlobPng(sheet);
        downloadBlob(blob, "sprite-sheet.png");
        toast(`Sprite sheet exported (${frames.length} frames, ${fmtBytes(blob.size)}).`);
        return;
      }
      if (settings.format === "svg") {
        let raster: string | undefined;
        if (settings.includeRaster) {
          const rasterCanvas = composeDocument(d, { scale: settings.scale, background: "transparent", includeObjects: false, includeRaster: true, pixelMode: modeRef.current === "pixel", frameIndex: d.activeFrame, photo: settings.applyPhoto ? photoRef.current : null });
          raster = rasterCanvas.toDataURL("image/png");
        }
        const svg = objectsToSvg(settings.includeObjects && modeRef.current !== "pixel" ? d.objects : [], d.width, d.height, settings.transparent ? "transparent" : d.bg, raster);
        downloadBlob(new Blob([svg], { type: "image/svg+xml" }), "drawing.svg");
        toast("SVG exported.");
        return;
      }
      const background = settings.format === "jpeg" && d.bg === "transparent" ? "#ffffff" : (settings.format === "png" || settings.format === "webp") && settings.transparent ? "transparent" : d.bg;
      const canvas = composeDocument(d, {
        scale: settings.scale,
        background,
        includeRaster: settings.includeRaster,
        includeObjects: settings.includeObjects,
        photo: settings.applyPhoto ? photoRef.current : null,
        pixelMode: modeRef.current === "pixel",
        frameIndex: d.activeFrame,
        motion: modeRef.current === "motion" ? motionRef.current : null,
        time: modeRef.current === "motion" ? playTimeRef.current : null,
      });
      const mime = settings.format === "jpeg" ? "image/jpeg" : settings.format === "webp" ? "image/webp" : "image/png";
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => {
            if (b) resolve(b);
            else reject(new Error("The image could not be made."));
          },
          mime,
          settings.format === "png" ? undefined : clamp(settings.quality, 0.3, 1),
        );
      });
      if (blob.type !== mime) throw new Error(`${mime} export is not supported by this browser.`);
      const ext = settings.format === "jpeg" ? "jpg" : settings.format;
      downloadBlob(blob, `drawing.${ext}`);
      toast(`Exported ${ext.toUpperCase()} · ${fmtBytes(blob.size)}.`);
    } catch (err) {
      toast(err instanceof Error ? err.message : "The export failed.", "error");
    }
  }

  async function canvasToBlobPng(canvas: HTMLCanvasElement): Promise<Blob> {
    return new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("The image could not be made."));
      }, "image/png");
    });
  }

  async function copyPng(settings: ExportSettings) {
    try {
      if (!navigator.clipboard || typeof ClipboardItem === "undefined") throw new Error("This browser cannot copy images.");
      const d = docRef.current!;
      const canvas = composeDocument(d, {
        scale: settings.scale,
        background: "transparent",
        includeRaster: settings.includeRaster,
        includeObjects: settings.includeObjects,
        photo: settings.applyPhoto ? photoRef.current : null,
        pixelMode: modeRef.current === "pixel",
        frameIndex: d.activeFrame,
      });
      const blob = await canvasToBlobPng(canvas);
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      toast("Image copied to clipboard.");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not copy the image.", "error");
    }
  }

  function cancelPointerEdit() {
    guidesRef.current = {};
    const drag = dragRef.current;
    if (!drag) return;
    const d = docRef.current!;
    if (drag.before && drag.layerId) {
      const layer = d.layers.find((l) => l.id === drag.layerId);
      if (layer) {
        const ctx = ctx2d(layer.canvas);
        ctx.clearRect(0, 0, d.width, d.height);
        ctx.drawImage(drag.before, 0, 0);
      }
    } else if (drag.before && drag.frameIndex != null) {
      d.pixelFrames[drag.frameIndex] = cloneCanvas(drag.before);
    }
    if (drag.beforeObjects && drag.kind !== "object-create" && drag.kind !== "connector" && drag.kind !== "freehand") {
      d.objects = JSON.parse(drag.beforeObjects) as VecObject[];
    }
    dragRef.current = null;
    bump();
    scheduleRender();
  }

  // Wait for a touch to move or lift before editing. A second finger can then
  // start a view gesture without leaving a dot on the artwork.
  function onCanvasPointerDown(e: ReactPointerEvent<HTMLCanvasElement>) {
    if (e.pointerType !== "touch") {
      if (nonTouchPointerRef.current !== null) return;
      // Ignore palm contact while a pen is drawing.
      if (pointersRef.current.size) {
        cancelPointerEdit();
        pointersRef.current.clear();
        touchPendingRef.current = null;
        touchPinchRef.current = false;
      }
      nonTouchPointerRef.current = e.pointerId;
      onPointerDown(e);
      return;
    }
    if (nonTouchPointerRef.current !== null) return;
    if (modal || boardPanel || presentFrame) return;
    try { canvasRef.current?.setPointerCapture(e.pointerId); } catch { /* pointer already ended */ }
    pointersRef.current.set(e.pointerId, localPoint(e));
    if (pointersRef.current.size >= 2) {
      touchPendingRef.current = null;
      cancelPointerEdit();
      touchPinchRef.current = true;
      const [a, b] = Array.from(pointersRef.current.values());
      const v = viewRef.current;
      dragRef.current = {
        kind: "pinch",
        pinchCenter: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        pinchDist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
        pinchZoom: v.zoom, pinchX: v.x, pinchY: v.y,
      };
      return;
    }
    if (!touchPinchRef.current) touchPendingRef.current = e;
  }

  function onCanvasPointerMove(e: ReactPointerEvent<HTMLCanvasElement>) {
    if (e.pointerType !== "touch" && nonTouchPointerRef.current === null && pointersRef.current.size) return;
    if (e.pointerType === "touch") {
      if (nonTouchPointerRef.current !== null) return;
      const pending = touchPendingRef.current;
      if (pending && pending.pointerId === e.pointerId) {
        const a = localPoint(pending);
        const b = localPoint(e);
        if (Math.hypot(a.x - b.x, a.y - b.y) < 3) return;
        touchPendingRef.current = null;
        onPointerDown(pending);
      }
      if (touchPinchRef.current && pointersRef.current.size < 2) return;
    }
    onPointerMove(e);
  }

  function onCanvasPointerUp(e: ReactPointerEvent<HTMLCanvasElement>, cancelled = false) {
    if (e.pointerType !== "touch") {
      if (nonTouchPointerRef.current !== e.pointerId) return;
      nonTouchPointerRef.current = null;
    }
    if (e.pointerType === "touch") {
      if (nonTouchPointerRef.current !== null) return;
      if (touchPinchRef.current) {
        pointersRef.current.delete(e.pointerId);
        if (pointersRef.current.size < 2) dragRef.current = null;
        if (pointersRef.current.size === 0) touchPinchRef.current = false;
        return;
      }
      const pending = touchPendingRef.current;
      if (pending?.pointerId === e.pointerId) {
        touchPendingRef.current = null;
        if (!cancelled) onPointerDown(pending);
      }
    }
    if (cancelled) {
      pointersRef.current.delete(e.pointerId);
      cancelPointerEdit();
    } else onPointerUp(e);
  }

  function onPointerDown(e: ReactPointerEvent<HTMLCanvasElement>) {
    if (textEditRef.current) commitTextEdit(false);
    if (modal || boardPanel || presentFrame) return;
    const canvas = canvasRef.current!;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    const lp = localPoint(e);
    pointersRef.current.set(e.pointerId, lp);
    if (pointersRef.current.size === 2 && e.pointerType !== "mouse" && (!dragRef.current || dragRef.current.kind === "pan")) {
      const pts = Array.from(pointersRef.current.values());
      const v0 = viewRef.current;
      const center = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      dragRef.current = {
        kind: "pinch",
        pinchCenter: center,
        pinchDist: Math.max(1, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)),
        pinchZoom: v0.zoom,
        pinchX: v0.x,
        pinchY: v0.y,
      };
      return;
    }
    if (e.pointerType === "mouse" && e.button === 2) return;
    const v = viewRef.current;
    const pt = { x: (lp.x - v.x) / v.zoom, y: (lp.y - v.y) / v.zoom };
    if (lineDraftRef.current && e.button === 0 && !spaceRef.current) {
      updateLineDraft(pt, e.shiftKey, e.altKey);
      const draft = lineDraftRef.current;
      const last = draft.points[draft.points.length - 1];
      if (Math.hypot(draft.cursor.x - last.x, draft.cursor.y - last.y) > 3 / v.zoom) {
        if (draft.endId) finishLineDraft();
        else { draft.points.push({ ...draft.cursor }); bump(); }
      }
      scheduleRender();
      return;
    }
    dragRef.current = null;
    if (spaceRef.current || e.button === 1 || tool === "hand") {
      dragRef.current = { kind: "pan", startSx: lp.x, startSy: lp.y, viewX: v.x, viewY: v.y };
      return;
    }
    if (e.button !== 0) return;
    const currentMode = mode;
    if (currentMode === "whiteboard" && tool === "laser") {
      laserRef.current.push({ ...pt, time: performance.now() });
      dragRef.current = { kind: "laser" };
      scheduleRender();
      return;
    }
    if (currentMode === "pixel") {
      pixelPointerDown(pt);
      return;
    }
    if (currentMode === "photo") {
      if (tool === "crop") {
        dragRef.current = { kind: "crop", sx: clamp(pt.x, 0, doc.width), sy: clamp(pt.y, 0, doc.height), ex: clamp(pt.x, 0, doc.width), ey: clamp(pt.y, 0, doc.height) };
        scheduleRender();
      } else {
        dragRef.current = { kind: "pan", startSx: lp.x, startSy: lp.y, viewX: v.x, viewY: v.y };
      }
      return;
    }
    const objectMode = currentMode === "whiteboard" || currentMode === "vector" || currentMode === "comic" || currentMode === "motion";
    if (tool === "select" && currentMode !== "motion" && startConnectorHandle(pt, e.altKey)) return;
    if (objectMode && (tool === "select" || tool === "arrow" || tool === "connector")) {
      const dot = hoverDotAt(pt);
      if (dot) {
        startConnectorFromDot(dot);
        return;
      }
    }
    if (tool === "select") {
      if (currentMode === "paint" && selectionRef.current && pointInPath(selectionRef.current.path, pt.x, pt.y)) {
        startRasterMove(pt);
        return;
      }
      const selectedLine = selectedIdsRef.current.length === 1 && doc.objects.some((o) => o.id === selectedIdsRef.current[0] && (o.type === "line" || o.type === "arrow"));
      const handle = selectedLine ? null : handleAtScreen(lp.x, lp.y);
      if (handle) {
        startVectorHandleDrag(handle, pt);
        return;
      }
      const hit = hitTopObject(doc.objects, pt, 8 / v.zoom);
      if (hit) {
        const members = groupMembers(hit, e.altKey || currentMode === "motion");
        let ids: string[];
        if (e.shiftKey) ids = selectedIds.includes(hit.id) ? selectedIds.filter((id) => !members.includes(id)) : Array.from(new Set([...selectedIds, ...members]));
        else ids = selectedIds.includes(hit.id) ? selectedIds : members;
        setSelectedIds(ids);
        if (ids.length === 0) return;
        if (currentMode === "motion") {
          setTrackId(hit.id);
          return;
        }
        startVectorDrag(ids, pt);
        return;
      }
      if (!e.shiftKey) setSelectedIds([]);
      if (currentMode === "paint") startRasterMarquee(pt);
      else startVectorMarquee(pt, e.shiftKey);
      return;
    }
    if (currentMode === "paint") {
      if (tool === "brush" || tool === "eraser") {
        startStroke(pt, pointerPressure(e), tool === "eraser");
        return;
      }
      if (tool === "blur") {
        startBlur(pt);
        return;
      }
      if (tool === "fill") {
        fillAt(pt);
        return;
      }
      if (tool === "gradient") {
        dragRef.current = { kind: "gradient", sx: pt.x, sy: pt.y, ex: pt.x, ey: pt.y };
        return;
      }
      if (tool === "eyedropper") {
        pickColorAt(pt);
        return;
      }
      if (tool === "shape") {
        startPaintShape(pt, e.shiftKey);
        return;
      }
      if (tool === "text") {
        e.preventDefault();
        startTextAt(pt);
        return;
      }
      if (tool === "lasso") {
        setRasterSelection(null);
        dragRef.current = { kind: "lasso", sx: pt.x, sy: pt.y, pathPoints: [pt] };
        return;
      }
      if (tool === "marquee") {
        startRasterMarquee(pt);
        return;
      }
      return;
    }
    if (currentMode === "vector") {
      if (tool === "pen") {
        penPointerDown(pt);
        return;
      }
      if (tool === "shape") {
        startObjectCreate(pt, e.shiftKey, shapeKind as ObjectType, false);
        return;
      }
      if (tool === "text") {
        e.preventDefault();
        startTextAt(pt);
        return;
      }
      return;
    }
    if (currentMode === "whiteboard") {
      if (tool === "sticky") {
        placeSticky(pt);
        return;
      }
      if (tool === "rect" || tool === "diamond" || tool === "ellipse") {
        startObjectCreate(pt, e.shiftKey, tool as ObjectType, false);
        return;
      }
      if (tool === "arrow" || tool === "connector" || tool === "line" || tool === "curved-arrow" || tool === "elbow-arrow") {
        startConnector(pt, tool === "line" ? "line" : "arrow", tool === "curved-arrow" ? "curved" : tool === "elbow-arrow" ? "elbow" : undefined);
        return;
      }
      if (tool === "shape") {
        startObjectCreate(pt, e.shiftKey, shapeKind as ObjectType, false);
        return;
      }
      if (tool === "text") {
        e.preventDefault();
        startTextAt(pt);
        return;
      }
      if (tool === "frame") {
        startObjectCreate(pt, e.shiftKey, "frame", false);
        return;
      }
      if (tool === "pen") {
        startFreehand(pt);
        return;
      }
      if (tool === "eraser") {
        eraseObjectAt(pt);
        return;
      }
      return;
    }
    if (currentMode === "comic") {
      if (tool === "panel") {
        startObjectCreate(pt, e.shiftKey, "frame", true);
        return;
      }
      if (tool === "bubble") {
        startObjectCreate(pt, e.shiftKey, "bubble", false);
        return;
      }
      if (tool === "thought") {
        startObjectCreate(pt, e.shiftKey, "thought", false);
        return;
      }
      if (tool === "caption") {
        startObjectCreate(pt, e.shiftKey, "caption", false);
        return;
      }
      if (tool === "text") {
        e.preventDefault();
        startTextAt(pt);
        return;
      }
      if (tool === "shape") {
        startObjectCreate(pt, e.shiftKey, shapeKind as ObjectType, false);
        return;
      }
      if (tool === "pen") {
        startFreehand(pt);
        return;
      }
    }
  }

  function onPointerMove(e: ReactPointerEvent<HTMLCanvasElement>) {
    const lp = localPoint(e);
    if (pointersRef.current.has(e.pointerId)) pointersRef.current.set(e.pointerId, lp);
    const v0 = viewRef.current;
    if (lineDraftRef.current && !dragRef.current) {
      updateLineDraft({ x: (lp.x - v0.x) / v0.zoom, y: (lp.y - v0.y) / v0.zoom }, e.shiftKey, e.altKey);
      return;
    }
    if (coordRef.current) coordRef.current.textContent = `${Math.floor((lp.x - v0.x) / v0.zoom)}, ${Math.floor((lp.y - v0.y) / v0.zoom)}`;
    const d = dragRef.current;
    if (!d) {
      const hoverMode = modeRef.current === "whiteboard" || modeRef.current === "vector" || modeRef.current === "comic" || modeRef.current === "motion";
      const canHover = hoverMode && (toolRef.current === "select" || toolRef.current === "arrow" || toolRef.current === "connector");
      if (canHover) {
        const pt = { x: (lp.x - v0.x) / v0.zoom, y: (lp.y - v0.y) / v0.zoom };
        const hit = hitTopObject(docRef.current!.objects, pt, 6 / v0.zoom);
        const nextId = hit && !["line", "arrow", "path"].includes(hit.type) ? hit.id : null;
        if (nextId !== hoverRef.current) {
          hoverRef.current = nextId;
          scheduleRender();
        }
        const dot = nextId ? hoverDotAt(pt) : null;
        if (canvasRef.current) canvasRef.current.style.cursor = dot ? "crosshair" : "";
      } else if (hoverRef.current) {
        hoverRef.current = null;
        if (canvasRef.current) canvasRef.current.style.cursor = "";
        scheduleRender();
      }
    }
    if (!d) return;
    if (d.kind === "pinch") {
      if (pointersRef.current.size >= 2 && d.pinchCenter && d.pinchDist && d.pinchZoom != null && d.pinchX != null && d.pinchY != null) {
        const pts = Array.from(pointersRef.current.values());
        const center = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
        const dist = Math.max(1, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
        const nextZoom = clamp(d.pinchZoom * (dist / d.pinchDist), 0.02, 32);
        const docX = (d.pinchCenter.x - d.pinchX) / d.pinchZoom;
        const docY = (d.pinchCenter.y - d.pinchY) / d.pinchZoom;
        const v = viewRef.current;
        v.zoom = nextZoom;
        v.x = center.x - docX * nextZoom;
        v.y = center.y - docY * nextZoom;
        setZoomPct(Math.round(nextZoom * 100));
        scheduleRender();
      }
      return;
    }
    const native = e.nativeEvent as PointerEvent & { getCoalescedEvents?: () => PointerEvent[] };
    const coalesced = typeof native.getCoalescedEvents === "function" ? native.getCoalescedEvents() : [native];
    const v = viewRef.current;
    const rect = canvasRef.current!.getBoundingClientRect();
    const toDocEv = (ev: { clientX: number; clientY: number }) => ({ x: (ev.clientX - rect.left - v.x) / v.zoom, y: (ev.clientY - rect.top - v.y) / v.zoom });
    const pt = toDocEv(e);
    switch (d.kind) {
      case "laser":
        for (const ev of coalesced.length ? coalesced : [native]) laserRef.current.push({ ...toDocEv(ev), time: performance.now() });
        scheduleRender();
        return;
      case "pan": {
        if (d.startSx == null || d.viewX == null) return;
        v.x = d.viewX + (lp.x - d.startSx);
        v.y = d.viewY! + (lp.y - d.startSy!);
        scheduleRender();
        return;
      }
      case "stroke": {
        for (const ev of coalesced) {
          const p = toDocEv(ev);
          d.engine!.move(p.x, p.y, pointerPressure(ev));
        }
        scheduleRender();
        return;
      }
      case "blur": {
        const layer = docRef.current!.layers.find((l) => l.id === d.layerId);
        if (!layer) return;
        const r = brushSize / 2;
        for (const ev of coalesced) {
          const p = toDocEv(ev);
          blurAt(layer.canvas, p.x, p.y, r, 0.4);
          d.bbox = unionBox(d.bbox, { x: p.x - r, y: p.y - r, w: r * 2, h: r * 2 });
        }
        scheduleRender();
        return;
      }
      case "paint-shape":
      case "object-create": {
        const kind = shapeKindForDrag(d);
        const c = constrainPoint(kind, d.sx!, d.sy!, pt.x, pt.y, e.shiftKey);
        d.ex = c.ex;
        d.ey = c.ey;
        d.shift = e.shiftKey;
        scheduleRender();
        return;
      }
      case "gradient": {
        d.ex = pt.x;
        d.ey = pt.y;
        scheduleRender();
        return;
      }
      case "vector-drag": {
        let dx = pt.x - d.sx!;
        let dy = pt.y - d.sy!;
        const rawDx = dx, rawDy = dy;
        guidesRef.current = {};
        if (d.snap && (modeRef.current === "whiteboard" || modeRef.current === "comic")) {
          // Snap the dragged object's top-left corner to the grid, not just the pointer delta.
          const anchor = d.startPos?.[(d.startIds ?? [])[0] ?? ""];
          if (anchor) {
            const nx = Math.round((anchor.x + dx) / GRID) * GRID;
            const ny = Math.round((anchor.y + dy) / GRID) * GRID;
            dx = nx - anchor.x;
            dy = ny - anchor.y;
          } else {
            dx = Math.round(dx / GRID) * GRID;
            dy = Math.round(dy / GRID) * GRID;
          }
        }
        if (d.snap && modeRef.current === "whiteboard" && d.startBox) {
          const box = d.startBox;
          const moving = { ...box, x: box.x + rawDx, y: box.y + rawDy };
          const objects = docRef.current!.objects;
          const targets = objects.filter((o) => !d.startIds?.includes(o.id) && o.visible !== false && o.type !== "frame").map((o) => boundsOf(o, objects));
          const aligned = alignToGuides(moving, targets, 6 / viewRef.current.zoom);
          if (aligned.guides.x !== undefined) dx = rawDx + aligned.dx;
          if (aligned.guides.y !== undefined) dy = rawDy + aligned.dy;
          guidesRef.current = aligned.guides;
        }
        for (const id of d.startIds ?? []) {
          const o = docRef.current!.objects.find((x) => x.id === id);
          const s = d.startPos?.[id];
          if (o && s) {
            const line = d.startLines?.[id];
            if (line) {
              o.x = line.x + dx; o.y = line.y + dy; o.w = line.w; o.h = line.h;
              if (line.elbowFixed) o.elbowFixed = { a: { x: line.elbowFixed.a.x + dx, y: line.elbowFixed.a.y + dy }, b: { x: line.elbowFixed.b.x + dx, y: line.elbowFixed.b.y + dy } };
              const moving = Math.abs(dx) + Math.abs(dy) > 0.01;
              o.startId = !moving || d.startIds?.includes(line.startId ?? "") ? line.startId : null;
              o.endId = !moving || d.startIds?.includes(line.endId ?? "") ? line.endId : null;
              o.startNorm = line.startNorm; o.endNorm = line.endNorm;
            } else {
              o.x = s.x + dx;
              o.y = s.y + dy;
            }
          }
        }
        scheduleRender();
        return;
      }
      case "connector-handle": {
        const obj = docRef.current!.objects.find((o) => o.id === d.connectorId);
        const points = d.connectorPoints;
        const index = d.connectorIndex;
        if (!obj || !points) return;
        if (!d.moved && Math.hypot(pt.x - (d.sx ?? pt.x), pt.y - (d.sy ?? pt.y)) < 3 / viewRef.current.zoom) return;
        if (d.elbowSegment) {
          const { a, b } = d.elbowSegment;
          const horizontal = Math.abs(a.y - b.y) < 0.01;
          obj.elbowFixed = horizontal
            ? { a: { x: a.x, y: pt.y }, b: { x: b.x, y: pt.y } }
            : { a: { x: pt.x, y: a.y }, b: { x: pt.x, y: b.y } };
          d.moved = true; scheduleRender(); return;
        }
        if (index == null) return;
        const last = points.length - 1;
        const isEnd = index === 0 || index === last;
        const hit = isEnd && !e.altKey ? connectorTarget(pt, obj.id) : null;
        let next = hit?.point ?? pt;
        if (e.shiftKey) {
          const neighbor = points[index === 0 ? 1 : index - 1];
          const c = constrainPoint("line", neighbor.x, neighbor.y, next.x, next.y, true);
          next = { x: c.ex, y: c.ey };
        }
        points[index] = next;
        if (index === 0) { obj.startId = hit?.obj.id ?? null; obj.startNorm = hit?.norm; }
        if (index === last) { obj.endId = hit?.obj.id ?? null; obj.endNorm = hit?.norm; }
        if (isElbow(obj)) {
          const a = points[0], b = points[points.length - 1];
          obj.x = a.x; obj.y = a.y; obj.w = b.x - a.x; obj.h = b.y - a.y;
        } else writeConnectorPoints(obj, points);
        d.moved = true;
        scheduleRender();
        return;
      }
      case "vector-resize": {
        const d0 = docRef.current!;
        const sb = d.startBox!;
        const handle = d.handle!;
        let nx = sb.x;
        let ny = sb.y;
        let nw = sb.w;
        let nh = sb.h;
        const ex = sb.x + sb.w;
        const ey = sb.y + sb.h;
        if (handle.includes("w")) {
          nx = Math.min(pt.x, ex - 4);
          nw = ex - nx;
        }
        if (handle.includes("e")) nw = Math.max(4, pt.x - sb.x);
        if (handle.includes("n")) {
          ny = Math.min(pt.y, ey - 4);
          nh = ey - ny;
        }
        if (handle.includes("s")) nh = Math.max(4, pt.y - sb.y);
        if (e.shiftKey && handle.length === 2 && sb.w > 0 && sb.h > 0) {
          const s = Math.max(nw / sb.w, nh / sb.h);
          nw = sb.w * s;
          nh = sb.h * s;
          if (handle.includes("w")) nx = ex - nw;
          if (handle.includes("n")) ny = ey - nh;
        }
        const sx = nw / Math.max(1, sb.w);
        const sy = nh / Math.max(1, sb.h);
        for (const id of d.startIds ?? []) {
          const o = d0.objects.find((x) => x.id === id);
          const b = d.startBoxes?.[id];
          if (!o || !b) continue;
          o.x = nx + (b.x - sb.x) * sx;
          o.y = ny + (b.y - sb.y) * sy;
          o.w = Math.max(1, b.w * sx);
          o.h = Math.max(1, b.h * sy);
        }
        scheduleRender();
        return;
      }
      case "vector-rotate": {
        const d0 = docRef.current!;
        const ids = d.startIds ?? [];
        const o = d0.objects.find((x) => x.id === ids[0]);
        const sb = d.startBox;
        if (!o || !sb) return;
        const center = { x: sb.x + sb.w / 2, y: sb.y + sb.h / 2 };
        const angle = Math.atan2(pt.y - center.y, pt.x - center.x);
        let rot = (d.startRotation ?? 0) + ((angle - (d.startPointerAngle ?? 0)) * 180) / Math.PI;
        if (e.shiftKey) rot = Math.round(rot / 15) * 15;
        o.rotation = rot;
        scheduleRender();
        return;
      }
      case "vector-marquee": {
        d.ex = pt.x;
        d.ey = pt.y;
        scheduleRender();
        return;
      }
      case "raster-marquee": {
        d.ex = clamp(pt.x, 0, docRef.current!.width);
        d.ey = clamp(pt.y, 0, docRef.current!.height);
        scheduleRender();
        return;
      }
      case "lasso": {
        const pts = d.pathPoints!;
        const last = pts[pts.length - 1];
        if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) > 1.5 / viewRef.current.zoom) {
          pts.push(pt);
          scheduleRender();
        }
        return;
      }
      case "raster-move": {
        if (!d.float || !d.selBounds) return;
        const dx = Math.round(pt.x - d.sx!);
        const dy = Math.round(pt.y - d.sy!);
        if (dx !== 0 || dy !== 0) d.moved = true;
        d.dx = dx;
        d.dy = dy;
        d.float.x = d.selBounds.x + dx;
        d.float.y = d.selBounds.y + dy;
        scheduleRender();
        return;
      }
      case "crop": {
        d.ex = clamp(pt.x, 0, docRef.current!.width);
        d.ey = clamp(pt.y, 0, docRef.current!.height);
        scheduleRender();
        return;
      }
      case "pen-drag": {
        const pen = penRef.current;
        if (pen && d.nodeIndex != null) {
          const p = pen.points[d.nodeIndex];
          if (p) {
            const dx = pt.x - p.x;
            const dy = pt.y - p.y;
            p.outX = dx;
            p.outY = dy;
            p.inX = -dx;
            p.inY = -dy;
            scheduleRender();
          }
        }
        return;
      }
      case "freehand": {
        const pts = d.pathPoints!;
        const thresh = 1.5 / viewRef.current.zoom;
        for (const ev of coalesced) {
          const p = toDocEv(ev);
          const last = pts[pts.length - 1];
          if (!last || Math.hypot(p.x - last.x, p.y - last.y) > thresh) pts.push(p);
        }
        scheduleRender();
        return;
      }
      case "connector": {
        d.ex = pt.x;
        d.ey = pt.y;
        const hit = e.altKey ? null : connectorTarget(pt, d.startAnchor?.id);
        d.snapId = hit?.obj.id ?? null;
        if (e.shiftKey) {
          const c = constrainPoint("line", d.sx!, d.sy!, pt.x, pt.y, true);
          d.ex = c.ex;
          d.ey = c.ey;
          d.snapId = null;
        }
        scheduleRender();
        return;
      }
      case "pixel-freehand": {
        const frame = docRef.current!.pixelFrames[d.frameIndex!];
        if (!frame) return;
        for (const ev of coalesced) {
          const p = toDocEv(ev);
          const px = Math.floor(p.x);
          const py = Math.floor(p.y);
          if (px === d.lastPx && py === d.lastPy) continue;
          for (const [lx, ly] of linePoints(d.lastPx!, d.lastPy!, px, py)) drawPixelAt(frame, lx, ly, Boolean(d.erase));
          d.lastPx = px;
          d.lastPy = py;
        }
        scheduleRender();
        return;
      }
      case "pixel-shape": {
        const c = constrainPoint(d.shapeTool === "pixel-line" ? "line" : "rect", d.sx!, d.sy!, Math.round(pt.x), Math.round(pt.y), e.shiftKey);
        d.ex = Math.round(c.ex);
        d.ey = Math.round(c.ey);
        scheduleRender();
        return;
      }
      default:
        return;
    }
  }

  function onPointerUp(e: ReactPointerEvent<HTMLCanvasElement>) {
    guidesRef.current = {};
    pointersRef.current.delete(e.pointerId);
    const d = dragRef.current;
    if (!d) return;
    if (d.kind === "pinch") {
      if (pointersRef.current.size < 2) dragRef.current = null;
      return;
    }
    dragRef.current = null;
    const docNow = docRef.current!;
    switch (d.kind) {
      case "pan":
        break;
      case "stroke": {
        const eng = d.engine;
        if (!eng) break;
        eng.end();
        const layer = docNow.layers.find((l) => l.id === d.layerId);
        if (layer && eng.bbox) {
          pushLayerPatch("Brush stroke", layer.id, d.before!, eng.bbox);
          bump();
        }
        break;
      }
      case "blur": {
        const layer = docNow.layers.find((l) => l.id === d.layerId);
        if (layer && d.bbox) {
          pushLayerPatch("Blur", layer.id, d.before!, d.bbox);
          bump();
        }
        break;
      }
      case "paint-shape": {
        const layer = docNow.layers.find((l) => l.id === d.layerId);
        if (!layer || !d.before) break;
        if (Math.abs((d.ex ?? 0) - (d.sx ?? 0)) < 2 && Math.abs((d.ey ?? 0) - (d.sy ?? 0)) < 2) break;
        const obj = makePaintShape(shapeKindForDrag(d), d.sx!, d.sy!, d.ex!, d.ey!);
        const ctx = ctx2d(layer.canvas);
        ctx.save();
        if (selectionRef.current) ctx.clip(selectionRef.current.path);
        drawObject(ctx, obj, []);
        ctx.restore();
        const pad = Math.max(obj.strokeWidth || 0, 2) + 2;
        const bbox = { x: Math.min(obj.x, obj.x + obj.w) - pad, y: Math.min(obj.y, obj.y + obj.h) - pad, w: Math.abs(obj.w) + pad * 2, h: Math.abs(obj.h) + pad * 2 };
        pushLayerPatch(`Shape: ${obj.type}`, layer.id, d.before, bbox);
        setTool("select");
        bump();
        break;
      }
      case "gradient": {
        if (!canEditLayer()) break;
        const layer = activeLayer();
        const before = cloneCanvas(layer.canvas);
        drawGradientOnLayer(layer, d.sx!, d.sy!, d.ex!, d.ey!);
        const bounds = selectionRef.current?.bounds ?? { x: 0, y: 0, w: docNow.width, h: docNow.height };
        pushLayerPatch("Gradient", layer.id, before, bounds);
        bump();
        break;
      }
      case "object-create": {
        const sx = d.sx ?? 0;
        const sy = d.sy ?? 0;
        const ex = d.ex ?? 0;
        const ey = d.ey ?? 0;
        if (Math.abs(ex - sx) < 4 && Math.abs(ey - sy) < 4) {
          const type = d.isPanel ? "panel" : d.objType ?? "rect";
          const defaults: Record<string, [number, number]> = { bubble: [190, 130], thought: [200, 140], caption: [220, 64], frame: d.isPanel ? [460, 320] : [480, 300] };
          const [dw, dh] = defaults[type] ?? [160, 110];
          d.ex = sx + dw;
          d.ey = sy + dh;
        }
        const obj = makeCreatedObject(d);
        if (obj.type === "frame") docNow.objects.unshift(obj);
        else docNow.objects.push(obj);
        pushObjectsHistory(d.isPanel ? "Add panel" : obj.type === "frame" ? "Add frame" : `Add ${obj.type}`, d.beforeObjects!, JSON.stringify(docNow.objects));
        setSelectedIds([obj.id]);
        finishCreation();
        bump();
        break;
      }
      case "vector-drag":
        pushObjectsHistory("Move", d.beforeObjects!, JSON.stringify(docNow.objects));
        bump();
        break;
      case "connector-handle":
        if (d.moved && d.beforeObjects) pushObjectsHistory("Edit line points", d.beforeObjects, JSON.stringify(docNow.objects));
        bump();
        break;
      case "vector-resize":
        pushObjectsHistory("Resize", d.beforeObjects!, JSON.stringify(docNow.objects));
        bump();
        break;
      case "vector-rotate":
        pushObjectsHistory("Rotate", d.beforeObjects!, JSON.stringify(docNow.objects));
        bump();
        break;
      case "vector-marquee": {
        const b = normalizeBox(d.sx!, d.sy!, d.ex!, d.ey!);
        if (b.w < 3 && b.h < 3) break;
        const picked = docNow.objects.filter((o) => {
          if (o.locked) return false;
          const ob = boundsOf(o, docNow.objects);
          return ob.x < b.x + b.w && ob.x + ob.w > b.x && ob.y < b.y + b.h && ob.y + ob.h > b.y;
        }).flatMap((o) => groupMembers(o));
        if (d.shift) setSelectedIds((prev) => Array.from(new Set([...prev, ...picked])));
        else setSelectedIds(Array.from(new Set(picked)));
        bump();
        break;
      }
      case "raster-marquee": {
        const b = clampBox(normalizeBox(d.sx!, d.sy!, d.ex!, d.ey!), docNow.width, docNow.height);
        if (b.w < 2 || b.h < 2) {
          setRasterSelection(null);
          break;
        }
        const path = new Path2D();
        path.rect(b.x, b.y, b.w, b.h);
        setRasterSelection({ path, bounds: b });
        bump();
        break;
      }
      case "lasso": {
        const pts = d.pathPoints ?? [];
        if (pts.length < 3) {
          setRasterSelection(null);
          break;
        }
        const path = new Path2D();
        path.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) path.lineTo(pts[i].x, pts[i].y);
        path.closePath();
        let minX = Number.POSITIVE_INFINITY;
        let minY = Number.POSITIVE_INFINITY;
        let maxX = Number.NEGATIVE_INFINITY;
        let maxY = Number.NEGATIVE_INFINITY;
        for (const p of pts) {
          minX = Math.min(minX, p.x);
          minY = Math.min(minY, p.y);
          maxX = Math.max(maxX, p.x);
          maxY = Math.max(maxY, p.y);
        }
        const x = clamp(Math.floor(minX), 0, docNow.width);
        const y = clamp(Math.floor(minY), 0, docNow.height);
        const bounds = { x, y, w: clamp(Math.ceil(maxX), 1, docNow.width) - x, h: clamp(Math.ceil(maxY), 1, docNow.height) - y };
        if (bounds.w < 2 || bounds.h < 2) {
          setRasterSelection(null);
          break;
        }
        setRasterSelection({ path, bounds });
        bump();
        break;
      }
      case "raster-move": {
        const layer = docNow.layers.find((l) => l.id === d.layerId);
        if (!layer || !d.float || !d.selBounds || !d.before || !selectionRef.current) break;
        const dx = d.moved ? d.dx ?? 0 : 0;
        const dy = d.moved ? d.dy ?? 0 : 0;
        ctx2d(layer.canvas).drawImage(d.float.canvas, d.float.x, d.float.y);
        const newPath = new Path2D();
        newPath.addPath(selectionRef.current.path, new DOMMatrix([1, 0, 0, 1, dx, dy]));
        const newBounds = { x: d.selBounds.x + dx, y: d.selBounds.y + dy, w: d.selBounds.w, h: d.selBounds.h };
        selectionRef.current = { path: newPath, bounds: newBounds };
        if (d.moved) {
          pushLayerPatch("Move selection", layer.id, d.before, unionBox(d.selBounds, newBounds));
        }
        bump();
        break;
      }
      case "crop": {
        const b = normalizeBox(d.sx!, d.sy!, d.ex!, d.ey!);
        setCropRect(b.w >= 8 && b.h >= 8 ? clampBox(b, docNow.width, docNow.height) : null);
        bump();
        break;
      }
      case "freehand": {
        const pts = simplifyPoints(d.pathPoints ?? [], 1.2 / viewRef.current.zoom);
        if (pts.length < 2) break;
        const geo = nodesFromPoints(pts, true);
        const obj = defaultObject("path", { id: uid("obj"), x: geo.x, y: geo.y, w: geo.w, h: geo.h, nodes: geo.nodes, closed: false, fill: "none", stroke: fg, strokeWidth: shapeStrokeWidth });
        docNow.objects.push(obj);
        pushObjectsHistory("Freehand path", d.beforeObjects!, JSON.stringify(docNow.objects));
        setSelectedIds([obj.id]);
        finishCreation();
        bump();
        break;
      }
      case "connector": {
        const startAnchor = d.startAnchor;
        if (!startAnchor) break;
        if (Math.hypot((d.ex ?? 0) - startAnchor.x, (d.ey ?? 0) - startAnchor.y) < 5 / viewRef.current.zoom) {
          lineDraftRef.current = {
            type: d.connectorType ?? "arrow", points: [{ x: startAnchor.x, y: startAnchor.y }],
            cursor: { x: startAnchor.x, y: startAnchor.y }, startId: startAnchor.id, startNorm: d.startNorm,
            style: d.connectorRoute ? { route: d.connectorRoute } : undefined,
          };
          setTool(d.connectorType ?? "arrow");
          bump();
          scheduleRender();
          break;
        }
        const endObj = d.snapId ? docNow.objects.find((o) => o.id === d.snapId) : undefined;
        const startObj = startAnchor.id ? docNow.objects.find((o) => o.id === startAnchor.id) : undefined;
        const sx = startAnchor.x;
        const sy = startAnchor.y;
        let ex = d.ex!;
        let ey = d.ey!;
        let endNorm: { x: number; y: number } | undefined;
        if (endObj) {
          const nb = normOnBorder(endObj, { x: d.ex!, y: d.ey! });
          endNorm = nb.norm;
          ex = nb.point.x;
          ey = nb.point.y;
        }
        if (!startObj && !endObj && Math.hypot(ex - sx, ey - sy) < 8) break;
        const obj = makeConnector(d.connectorType ?? "arrow", [{ x: sx, y: sy }, { x: ex, y: ey }], startAnchor.id, d.startNorm, d.snapId ?? undefined, endNorm);
        if (d.connectorRoute) obj.route = d.connectorRoute;
        docNow.objects.push(obj);
        pushObjectsHistory("Add connector", d.beforeObjects!, JSON.stringify(docNow.objects));
        setSelectedIds([obj.id]);
        finishCreation();
        bump();
        break;
      }
      case "pixel-freehand": {
        if (d.frameIndex != null && d.before) {
          pushFramePatch("Pixel draw", d.frameIndex, d.before, { x: 0, y: 0, w: docNow.width, h: docNow.height });
          bump();
        }
        break;
      }
      case "pixel-shape": {
        const frame = d.frameIndex != null ? docNow.pixelFrames[d.frameIndex] : undefined;
        if (frame && d.before && d.shapeTool) {
          drawPixelShapeOn(ctx2d(frame), d.shapeTool, d.sx!, d.sy!, d.ex!, d.ey!, false);
          pushFramePatch("Pixel shape", d.frameIndex!, d.before, { x: 0, y: 0, w: docNow.width, h: docNow.height });
          bump();
        }
        break;
      }
      default:
        break;
    }
    scheduleRender();
  }

  function onDoubleClick(e: ReactMouseEvent<HTMLCanvasElement>) {
    if (modal) return;
    if (lineDraftRef.current) {
      finishLineDraft();
      return;
    }
    if (tool === "pen") {
      finishPen(false);
      return;
    }
    if (tool !== "select" || mode === "pixel" || mode === "photo") return;
    const pt = docPoint(e);
    const hit = hitTopObject(docRef.current!.objects, pt, 6 / viewRef.current.zoom);
    if (!hit) {
      // Like Excalidraw: double-click on empty canvas starts a new text box.
      e.preventDefault();
      startTextAt(pt);
      return;
    }
    const editable = ["text", "sticky", "bubble", "thought", "caption", "frame", "rect", "roundRect", "ellipse", "diamond", "triangle", "star", "line", "arrow"];
    setSelectedIds([hit.id]);
    if (editable.includes(hit.type) && !hit.locked) {
      openTextEdit(hit, false, JSON.stringify(docRef.current!.objects));
      bump();
      scheduleRender();
    }
  }

  function switchMode(next: Mode) {
    if (next === modeRef.current) return;
    setPresentFrame(null);
    setBoardPanel(null);
    if (penRef.current) finishPen(false);
    lineDraftRef.current = null;
    if (dragRef.current) cancelPointerEdit();
    setMotionPlaying(false);
    setPixelPlaying(false);
    dragRef.current = null;
    const d = docRef.current!;
    if (modeRef.current === "whiteboard" && next !== "whiteboard" && boardPrevRef.current) {
      const prev = boardPrevRef.current;
      if (d.bg === BOARD_BG && prev.bg !== BOARD_BG) d.bg = prev.bg;
      if (fg === BOARD_INK || fg === prev.fg) setFg(prev.fg);
      setShapeFill(prev.shapeFill);
      boardPrevRef.current = null;
    }
    if (next === "whiteboard") {
      boardPrevRef.current = { bg: d.bg, fg, shapeFill };
      if (isLightHex(d.bg)) d.bg = BOARD_BG;
      if (d.bg !== "transparent" && !isLightHex(d.bg) && !isLightHex(fg)) setFg(BOARD_INK);
      if (shapeFill === "fill") setShapeFill("stroke");
    }
    setMode(next);
    modeRef.current = next;
    markDirty();
    setTool(DEFAULT_TOOL[next]);
    setCropRect(null);
    setMenuOpen(false);
    if (next === "motion") setTrackId(docRef.current!.activeLayerId);
    bump();
    scheduleRender();
    // Timelines and panels change the viewport size. Refit after the new layout is in place.
    window.requestAnimationFrame(() => {
      fitView();
    });
  }

  function onImageInput(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    e.target.value = "";
    if (file) void openImageFile(file);
  }

  function onProjectInput(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    e.target.value = "";
    if (file) void openProjectFile(file);
  }

  function handleDroppedFile(file: File) {
    if (file.type.startsWith("image/")) void openImageFile(file);
    else if (file.type === "application/json" || file.name.toLowerCase().endsWith(".json")) void openProjectFile(file);
    else toast("Drop an image or a Drawing Studio project file.", "error");
  }

  function moveSelectionBy(dx: number, dy: number) {
    if (!canEditLayer()) return;
    const sel = selectionRef.current;
    if (!sel) return;
    const layer = activeLayer();
    const before = cloneCanvas(layer.canvas);
    const fb = sel.bounds;
    const tmp = makeCanvas(fb.w, fb.h);
    const tc = ctx2d(tmp);
    tc.save();
    tc.translate(-fb.x, -fb.y);
    tc.clip(sel.path);
    tc.drawImage(layer.canvas, 0, 0);
    tc.restore();
    const lc = ctx2d(layer.canvas);
    lc.save();
    lc.globalCompositeOperation = "destination-out";
    lc.fill(sel.path);
    lc.restore();
    lc.drawImage(tmp, fb.x + dx, fb.y + dy);
    const newPath = new Path2D();
    newPath.addPath(sel.path, new DOMMatrix([1, 0, 0, 1, dx, dy]));
    const nb = { x: fb.x + dx, y: fb.y + dy, w: fb.w, h: fb.h };
    selectionRef.current = { path: newPath, bounds: nb };
    pushLayerPatch("Nudge selection", layer.id, before, unionBox(fb, nb));
    bump();
  }

  function handleKeyDown(e: KeyboardEvent) {
    if (exportProgress !== null || restoring) return;
    if (boardPanel) return;
    if (presentFrame) {
      if (e.key === "Escape") { e.preventDefault(); setPresentFrame(null); scheduleRender(); }
      else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); stepBoardFrame(1); }
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); stepBoardFrame(-1); }
      return;
    }
    if (e.key === "Escape") {
      if (modal) {
        setModal(null);
        e.preventDefault();
        return;
      }
      if (menuOpen) {
        setMenuOpen(false);
        return;
      }
    }
    const target = e.target as HTMLElement | null;
    if (textEditRef.current) {
      if (e.key === "Escape") {
        e.preventDefault();
        commitTextEdit(true);
        return;
      }
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        commitTextEdit(false);
      }
      return;
    }
    if (isTypingTarget(target) || modal) return;
    const mod = e.metaKey || e.ctrlKey;
    const key = e.key;
    const lower = key.toLowerCase();
    if (modeRef.current === "whiteboard") {
      if (mod && lower === "f") { e.preventDefault(); setBoardPanel("find"); return; }
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(key) && (mod || e.altKey)) {
        if (boardFlowchartStep(key, mod)) { e.preventDefault(); return; }
      }
    }
    if (mod && e.altKey && (e.code === "KeyC" || e.code === "KeyV")) {
      e.preventDefault();
      if (e.code === "KeyC") copyObjectStyle();
      else pasteObjectStyle();
      return;
    }
    if (mod && lower === "k") {
      e.preventDefault();
      setModal("commands");
      return;
    }
    if (mod && lower === "s") {
      e.preventDefault();
      void saveProjectFile();
      return;
    }
    if (mod && lower === "o") {
      e.preventDefault();
      imageInputRef.current?.click();
      return;
    }
    if (mod && lower === "e") {
      e.preventDefault();
      setModal("export");
      return;
    }
    if (mod && key === "/") {
      e.preventDefault();
      setModal("shortcuts");
      return;
    }
    if (mod && lower === "z") {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }
    if (mod && lower === "y") {
      e.preventDefault();
      redo();
      return;
    }
    if (mod && lower === "c") {
      copySelection();
      return;
    }
    if (mod && lower === "x") {
      cutSelection();
      return;
    }
    if (mod && lower === "v") return;
    if (mod && lower === "d") {
      e.preventDefault();
      duplicateObjects();
      return;
    }
    if (mod && lower === "a") {
      e.preventDefault();
      if (modeRef.current === "paint" || modeRef.current === "photo") {
        selectAllRaster();
      } else if (modeRef.current !== "pixel" && docRef.current!.objects.length > 0) {
        setSelectedIds(docRef.current!.objects.filter((o) => !o.locked).map((o) => o.id));
        bump();
      }
      return;
    }
    if (mod && lower === "0") {
      e.preventDefault();
      fitView();
      return;
    }
    if (mod && (key === "=" || key === "+")) {
      e.preventDefault();
      zoomStep(1.2);
      return;
    }
    if (mod && key === "-") {
      e.preventDefault();
      zoomStep(1 / 1.2);
      return;
    }
    if (mod && lower === "g") {
      e.preventDefault();
      groupSelection(e.shiftKey);
      return;
    }
    if (mod) return;
    if (key === "Delete" || key === "Backspace") {
      e.preventDefault();
      if (penRef.current) {
        cancelPen();
        return;
      }
      deleteSelection();
      return;
    }
    if (key === "Enter" && penRef.current) {
      e.preventDefault();
      finishPen(false);
      return;
    }
    if (key === "Enter" && lineDraftRef.current) {
      e.preventDefault();
      finishLineDraft();
      return;
    }
    if (key === "Escape") {
      if (lineDraftRef.current) {
        lineDraftRef.current = null;
        bump();
        scheduleRender();
        return;
      }
      if (focusMode) {
        setFocusMode(false);
        return;
      }
      if (penRef.current) {
        cancelPen();
        return;
      }
      if (dragRef.current) {
        cancelPointerEdit();
        return;
      }
      if (selectedIdsRef.current.length > 0 || selectionRef.current) {
        deselectAll();
        return;
      }
      if (toolRef.current !== DEFAULT_TOOL[modeRef.current]) {
        setTool(DEFAULT_TOOL[modeRef.current]);
        return;
      }
      if (window.innerWidth <= 860 && showRight) setShowRight(false);
      return;
    }
    if (key === " ") {
      if (!e.repeat) {
        spaceRef.current = true;
        setSpaceHeld(true);
      }
      e.preventDefault();
      return;
    }
    if (key === "Tab") {
      if (target !== canvasRef.current || e.shiftKey) return;
      e.preventDefault();
      setFocusMode((v) => !v);
      return;
    }
    if (key === "Shift" || key === "Alt" || key === "Control" || key === "Meta" || key === "CapsLock") return;
    if (/^[1-8]$/.test(key) && (modeRef.current === "paint" || modeRef.current === "photo")) {
      const preset = BRUSH_PRESETS[Number(key) - 1];
      if (preset) setBrushId(preset.id);
      return;
    }
    if (key === "[") {
      setBrushSize((s) => clamp(Math.round(s / 1.15), 1, 400));
      return;
    }
    if (key === "]") {
      setBrushSize((s) => clamp(Math.round(s * 1.15) + 1, 1, 400));
      return;
    }
    if (lower === "x") {
      swapColors();
      return;
    }
    if (key === "ArrowLeft" || key === "ArrowRight" || key === "ArrowUp" || key === "ArrowDown") {
      e.preventDefault();
      const step = e.shiftKey ? 10 : 1;
      const dx = key === "ArrowLeft" ? -step : key === "ArrowRight" ? step : 0;
      const dy = key === "ArrowUp" ? -step : key === "ArrowDown" ? step : 0;
      if (selectionRef.current && modeRef.current === "paint") {
        moveSelectionBy(dx, dy);
        return;
      }
      nudgeSelection(dx, dy);
      return;
    }
    const toolId = TOOL_KEYS[modeRef.current]?.[lower];
    if (toolId) setTool(toolId);
  }

  const latestRef = useRef({ openImageFile, pasteInternal, modal, exportProgress, restoring });
  latestRef.current = { openImageFile, pasteInternal, modal, exportProgress, restoring };

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    fitView();
    const ro = new ResizeObserver(() => {
      if (!viewInitRef.current) fitView();
      else scheduleRender();
    });
    ro.observe(wrap);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => wheelRef.current(e);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const saved = await loadAutosave();
        if (cancelled) return;
        if (!saved) {
          toast("Tip: Ctrl K opens commands. Ctrl / shows shortcuts. Hold Space to pan.");
          return;
        }
        await applySavedProject(saved, false, () => cancelled);
        if (cancelled) return;
        historyRef.current = new History();
        setHistTick((t) => t + 1);
        toast("Restored your last session.");
      } catch {
        if (!cancelled) toast("The saved session could not be restored. You can still open a project file.", "error");
      } finally {
        if (!cancelled) setRestoring(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => keyHandlerRef.current(e);
    const up = (e: KeyboardEvent) => {
      if (e.key === " ") {
        spaceRef.current = false;
        setSpaceHeld(false);
      }
    };
    const blur = () => {
      spaceRef.current = false;
      setSpaceHeld(false);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (isTypingTarget(target) || textEditRef.current || latestRef.current.modal || latestRef.current.exportProgress !== null || latestRef.current.restoring) return;
      const text = e.clipboardData?.getData("text/plain") ?? "";
      if (modeRef.current === "whiteboard" && /^\s*(flowchart|graph)\s+/i.test(text)) {
        e.preventDefault();
        try { insertBoardObjects(flowchartObjects(text)); }
        catch (error) { toast(error instanceof Error ? error.message : "Could not import flowchart.", "error"); }
        return;
      }
      const items = e.clipboardData?.items;
      if (items) {
        for (const item of Array.from(items)) {
          if (item.type.startsWith("image/")) {
            const file = item.getAsFile();
            if (file) {
              e.preventDefault();
              void latestRef.current.openImageFile(file);
              return;
            }
          }
        }
      }
      latestRef.current.pasteInternal();
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  useEffect(() => {
    const prevTitle = document.title;
    const prevOverflow = document.body.style.overflow;
    document.title = "Drawing Studio";
    document.body.style.overflow = "hidden";
    return () => {
      document.title = prevTitle;
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    if (!motionPlaying) return;
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const dur = Math.max(0.1, motionRef.current.duration);
      playTimeRef.current += dt;
      let alive = true;
      if (playTimeRef.current >= dur) {
        if (motionRef.current.loop) playTimeRef.current = playTimeRef.current % dur;
        else {
          playTimeRef.current = dur;
          alive = false;
          setMotionPlaying(false);
        }
      }
      setPlayTime(playTimeRef.current);
      if (document.hidden) renderRef.current();
      else scheduleRender();
      if (alive) raf = window.requestAnimationFrame(step);
    };
    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, [motionPlaying]);

  useEffect(() => {
    if (!pixelPlaying) return;
    const d = docRef.current!;
    if (d.pixelFrames.length < 2) {
      setPixelPlaying(false);
      toast("Add more frames to play the animation.");
      return;
    }
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const interval = 1000 / Math.max(1, pixelFps);
      if (now - last >= interval) {
        last = now - ((now - last) % interval);
        playFrameRef.current = (playFrameRef.current + 1) % d.pixelFrames.length;
        d.activeFrame = playFrameRef.current;
        if (document.hidden) renderRef.current();
        else scheduleRender();
        bump();
      }
      raf = window.requestAnimationFrame(step);
    };
    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, [pixelPlaying, pixelFps]);

  const trackKey = mode === "motion" ? trackId : "";
  useEffect(() => {
    if (!trackKey) return;
    const val = sampleAnim(motion, trackKey, playTime);
    setKfDraft({ x: val.x, y: val.y, scale: val.scale, rotation: val.rotation, opacity: val.opacity });
  }, [trackKey, motion, playTime]);

  renderRef.current = renderView;
  keyHandlerRef.current = handleKeyDown;
  wheelRef.current = handleWheel;

  function undo() {
    coalesceRef.current = null;
    layerCoalesceRef.current = null;
    const label = historyRef.current.undo();
    if (label) {
      afterHistory();
      toast(`Undo: ${label}`);
    }
  }

  function redo() {
    coalesceRef.current = null;
    layerCoalesceRef.current = null;
    const label = historyRef.current.redo();
    if (label) {
      afterHistory();
      toast(`Redo: ${label}`);
    }
  }

  function harmonySwatches(): { label: string; colors: string[] }[] {
    const { r, g, b } = hexToRgb(fg);
    const { h, s, l } = rgbToHsl(r, g, b);
    const ll = clamp(l, 25, 75);
    return [
      { label: "Complement", colors: [fg, hslToHex(h + 180, s, ll)] },
      { label: "Analogous", colors: [hslToHex(h - 30, s, ll), fg, hslToHex(h + 30, s, ll)] },
      { label: "Triadic", colors: [fg, hslToHex(h + 120, s, ll), hslToHex(h + 240, s, ll)] },
    ];
  }

  function toggleBrowserFullscreen() {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    } else if (document.documentElement.requestFullscreen) {
      void document.documentElement.requestFullscreen().catch(() => toast("Fullscreen is not available in this browser.", "error"));
    } else {
      toast("Fullscreen is not available in this browser.", "error");
    }
  }

  function updatePhoto(patch: Partial<PhotoAdjust>) {
    setPhoto((prev) => ({ ...prev, ...patch }));
    if (modeRef.current === "photo") scheduleRender();
    markDirty();
  }

  const activeToolDef = MODE_TOOLS[mode].find((t) => t.id === tool);
  const undoEntry = historyRef.current.undoStack[historyRef.current.undoStack.length - 1];
  const redoEntry = historyRef.current.redoStack[historyRef.current.redoStack.length - 1];
  const boardShapeTool = mode === "whiteboard" && (tool === "rect" || tool === "diamond" || tool === "ellipse" || tool === "line" || tool === "arrow" || tool === "curved-arrow" || tool === "elbow-arrow");
  const shapeOptsVisible =
    ((mode === "paint" || mode === "vector" || mode === "whiteboard") && tool === "shape") ||
    boardShapeTool ||
    ((mode === "comic" || mode === "whiteboard") && (tool === "panel" || tool === "bubble" || tool === "thought" || tool === "caption"));
  const hasRasterTool = mode === "paint" || mode === "photo";
  const sidebarOpen = showRight;
  const motionTargets: TrackTarget[] = [
    ...doc.layers.map((l) => ({ id: l.id, label: l.name, kind: "layer" as const })),
    ...doc.objects.map((o) => ({ id: o.id, label: o.name || o.type, kind: "object" as const })),
  ];

  function buildCommands(): PaletteCommand[] {
    const list: PaletteCommand[] = [];
    for (const m of MODES) list.push({ id: `mode-${m.id}`, title: `Switch to ${m.label} workspace`, group: "Workspace", run: () => switchMode(m.id) });
    for (const t of MODE_TOOLS[modeRef.current]) list.push({ id: `tool-${t.id}`, title: `Tool: ${t.label}`, group: "Tools", hint: t.key.toUpperCase(), run: () => setTool(t.id) });
    list.push(
      { id: "new", title: "New document", group: "Document", run: () => setModal("new") },
      { id: "resize", title: "Resize canvas", group: "Document", run: () => setModal("resize") },
      { id: "crop", title: "Crop canvas", group: "Document", run: () => beginDocumentCrop() },
      { id: "rotate", title: "Rotate canvas 90°", group: "Document", run: () => rotateDocument() },
      { id: "flip-h", title: "Flip canvas horizontally", group: "Document", run: () => flipDocument(true) },
      { id: "flip-v", title: "Flip canvas vertically", group: "Document", run: () => flipDocument(false) },
      { id: "open-image", title: "Open image or photo", group: "Document", hint: "Ctrl O", run: () => imageInputRef.current?.click() },
      { id: "open-project", title: "Open project file", group: "Document", run: () => projectInputRef.current?.click() },
      { id: "save", title: "Save project file", group: "Document", hint: "Ctrl S", run: () => void saveProjectFile() },
      { id: "sample", title: "Load sample artwork", group: "Document", run: () => openSampleImage() },
      { id: "undo", title: "Undo", group: "Edit", hint: "Ctrl Z", run: () => undo() },
      { id: "redo", title: "Redo", group: "Edit", hint: "Ctrl Shift Z", run: () => redo() },
      { id: "duplicate", title: "Duplicate selection", group: "Edit", hint: "Ctrl D", run: () => duplicateObjects() },
      { id: "delete", title: "Delete selection", group: "Edit", hint: "Del", run: () => deleteSelection() },
      { id: "fit", title: "Fit canvas to screen", group: "View", hint: "Ctrl 0", run: () => fitView() },
      { id: "focus", title: "Toggle focus mode", group: "View", run: () => setFocusMode((v) => !v) },
      { id: "grid", title: "Toggle grid", group: "View", run: () => setShowGrid((v) => !v) },
      { id: "rulers", title: "Toggle rulers", group: "View", run: () => setShowRulers((v) => !v) },
      { id: "frame", title: "Add pixel frame", group: "Animation", run: () => addPixelFrame(false) },
      { id: "keyframe", title: "Set keyframe at playhead", group: "Animation", run: () => setKeyframe() },
      { id: "export", title: "Export…", group: "File", hint: "Ctrl E", run: () => setModal("export") },
      { id: "shortcuts", title: "Keyboard shortcuts", group: "Help", hint: "Ctrl /", run: () => setModal("shortcuts") },
    );
    return list;
  }
  const paletteCommands = buildCommands();

  function menuAction(fn: () => void) {
    setMenuOpen(false);
    fn();
  }

  return (
    <div
      ref={rootRef}
      className="ds-root"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const file = e.dataTransfer.files?.[0];
        if (file) handleDroppedFile(file);
      }}
    >
      {/* Top bar */}
      <header className="ds-header flex h-12 shrink-0 items-center gap-1.5 border-b border-white/[0.07] bg-[#0d1016] px-2">
        <div className="flex items-center gap-2 pr-1.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#ff8a4c] text-[#1a0d04]">
            <Brush className="h-4 w-4" />
          </span>
          <div className="hidden flex-col leading-tight xl:flex">
            <span className="text-[12px] font-bold tracking-tight text-white">Drawing Studio</span>
            <span className="font-mono text-[9px] uppercase tracking-[.16em] text-white/35">All-in-one canvas</span>
          </div>
        </div>
        <div className="relative">
          <IconButton title="Main menu" active={menuOpen} onClick={() => setMenuOpen((v) => !v)}>
            <Menu className="h-4 w-4" />
          </IconButton>
          {menuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
              <div className="ds-glass ds-pop ds-scroll absolute left-0 top-full z-50 mt-1.5 max-h-[78vh] w-64 overflow-y-auto rounded-xl border border-white/10 p-1.5 shadow-2xl">
                {[
                  { label: "New document…", icon: FilePlus, hint: "", run: () => setModal("new") },
                  { label: "Resize canvas…", icon: Maximize2, hint: "", run: () => setModal("resize") },
                  { label: "Crop canvas", icon: Crop, hint: "", run: () => beginDocumentCrop() },
                  { label: "Open image…", icon: FolderOpen, hint: "Ctrl O", run: () => imageInputRef.current?.click() },
                  { label: "Open project…", icon: FolderOpen, hint: "", run: () => projectInputRef.current?.click() },
                  { label: "Save project", icon: Save, hint: "Ctrl S", run: () => void saveProjectFile() },
                  { label: "Rotate canvas 90°", icon: RotateCw, hint: "", run: () => rotateDocument() },
                  { label: "Flip canvas horizontally", icon: FlipHorizontal, hint: "", run: () => flipDocument(true) },
                  { label: "Flip canvas vertically", icon: FlipVertical, hint: "", run: () => flipDocument(false) },
                  { label: "Load sample artwork", icon: Sparkles, hint: "", run: () => openSampleImage() },
                  { label: "Toggle fullscreen", icon: Maximize2, hint: "", run: () => toggleBrowserFullscreen() },
                ].map((item) => (
                  <button key={item.label} type="button" onClick={() => menuAction(item.run)} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[12px] text-white/75 transition hover:bg-white/[0.07] hover:text-white">
                    <item.icon className="h-3.5 w-3.5 text-white/45" />
                    <span className="flex-1">{item.label}</span>
                    {item.hint && <span className="font-mono text-[9px] text-white/30">{item.hint}</span>}
                  </button>
                ))}
                <div className="my-1 h-px bg-white/[0.07]" />
                <button type="button" onClick={() => menuAction(() => setModal("shortcuts"))} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[12px] text-white/75 transition hover:bg-white/[0.07] hover:text-white">
                  <HelpCircle className="h-3.5 w-3.5 text-white/45" />
                  <span className="flex-1">Keyboard shortcuts</span>
                  <span className="font-mono text-[9px] text-white/30">Ctrl /</span>
                </button>
                <button type="button" onClick={() => menuAction(() => setFocusMode(true))} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[12px] text-white/75 transition hover:bg-white/[0.07] hover:text-white">
                  <Focus className="h-3.5 w-3.5 text-white/45" />
                  <span className="flex-1">Focus mode</span>
                </button>
              </div>
            </>
          )}
        </div>
        <div className="mx-1 hidden h-6 w-px bg-white/[0.08] sm:block" />
        <nav className="ds-workspaces flex min-w-0 items-center gap-0.5 overflow-x-auto" aria-label="Workspaces">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              title={`${m.label} workspace`}
              aria-label={`${m.label} workspace`}
              aria-pressed={mode === m.id}
              onClick={() => switchMode(m.id)}
              className={
                "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-semibold transition " +
                (mode === m.id ? "bg-[#ff8a4c] text-[#1a0d04] shadow-[0_6px_18px_-8px_rgba(255,138,76,.9)]" : "text-white/55 hover:bg-white/[0.06] hover:text-white")
              }
            >
              <m.icon className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">{m.label}</span>
            </button>
          ))}
        </nav>
        <div className="ds-header-actions ml-auto flex items-center gap-1">
          <IconButton title={undoEntry ? `Undo: ${undoEntry.label} (Ctrl Z)` : "Nothing to undo"} onClick={undo} disabled={!undoEntry}>
            <Undo2 className="h-4 w-4" />
          </IconButton>
          <IconButton title={redoEntry ? `Redo: ${redoEntry.label} (Ctrl Shift Z)` : "Nothing to redo"} onClick={redo} disabled={!redoEntry}>
            <Redo2 className="h-4 w-4" />
          </IconButton>
          <div className="mx-1 hidden h-6 w-px bg-white/[0.08] md:block" />
          <IconButton title="Zoom out (Ctrl -)" onClick={() => zoomStep(1 / 1.2)} className="hidden md:inline-flex">
            <ZoomOut className="h-4 w-4" />
          </IconButton>
          <button type="button" title="Fit to screen (Ctrl 0)" onClick={fitView} className="hidden h-8 min-w-[52px] items-center justify-center rounded-lg border border-white/10 bg-white/[0.02] px-2 font-mono text-[10px] text-white/65 transition hover:border-white/25 hover:text-white md:inline-flex">
            {zoomPct}%
          </button>
          <button type="button" title="Zoom to 100%" onClick={() => zoomTo(1)} className="hidden h-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.02] px-2 font-mono text-[10px] text-white/65 transition hover:border-white/25 hover:text-white lg:inline-flex">
            1:1
          </button>
          <IconButton title="Zoom in (Ctrl +)" onClick={() => zoomStep(1.2)} className="hidden md:inline-flex">
            <ZoomIn className="h-4 w-4" />
          </IconButton>
          <IconButton title="Fit to screen (Ctrl 0)" onClick={fitView} className="hidden lg:inline-flex">
            <Maximize2 className="h-4 w-4" />
          </IconButton>
          <div className="mx-1 hidden h-6 w-px bg-white/[0.08] sm:block" />
          <IconButton title="Grid" active={showGrid} onClick={() => setShowGrid((v) => !v)} className="hidden sm:inline-flex">
            <Grid3x3 className="h-4 w-4" />
          </IconButton>
          <IconButton title={showLeft ? "Hide tool rail" : "Show tool rail"} active={showLeft} onClick={() => setShowLeft((v) => !v)}>
            <PanelLeft className="h-4 w-4" />
          </IconButton>
          <IconButton title={showRight ? "Hide side panel" : "Show side panel"} active={showRight} onClick={() => setShowRight((v) => !v)}>
            <PanelRight className="h-4 w-4" />
          </IconButton>
          <IconButton title="Focus mode" active={focusMode} onClick={() => setFocusMode((v) => !v)}>
            <Focus className="h-4 w-4" />
          </IconButton>
          <IconButton title="Keyboard shortcuts (Ctrl /)" onClick={() => setModal("shortcuts")} className="hidden md:inline-flex">
            <HelpCircle className="h-4 w-4" />
          </IconButton>
          <button type="button" onClick={() => setModal("export")} className="ml-1 inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#ff8a4c] px-3 text-[11px] font-bold text-[#1a0d04] transition hover:bg-[#ffa06c]">
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Export</span>
          </button>
        </div>
      </header>

      {/* Contextual options bar */}
      {!focusMode && !presentFrame && (
        <div className="ds-options ds-panel flex min-h-[42px] shrink-0 flex-wrap items-center gap-x-3 gap-y-1.5 border-b px-3 py-1.5">
          <div className="flex items-center gap-1.5">
            <button type="button" title="Foreground color" onClick={() => chooseFg(fg)} className="h-6 w-6 rounded-lg border-2 border-white/70 shadow-inner" style={{ background: fg }} />
            <button type="button" title="Swap colors (X)" onClick={swapColors} className="text-white/40 transition hover:text-white">
              <Shuffle className="h-3.5 w-3.5" />
            </button>
            <label title="Background color" className="relative h-6 w-6 cursor-pointer overflow-hidden rounded-lg border border-white/25" style={{ background: bgColor }}>
              <input
                type="color"
                value={isHexColor(bgColor) ? bgColor.toLowerCase() : "#ffffff"}
                onChange={(e) => setBgColor(e.target.value)}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </label>
          </div>
          <div className="h-5 w-px bg-white/[0.08]" />
          <span className="hidden items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-white/40 lg:flex">
            {activeToolDef && <activeToolDef.icon className="h-3.5 w-3.5 text-[#ff8a4c]" />}
            {activeToolDef?.label ?? tool}
            <span className="rounded border border-white/10 px-1 text-[9px] text-white/35">{activeToolDef?.key.toUpperCase()}</span>
          </span>
          {hasRasterTool && (
            <>
              <StudioSelect
                value={brushId}
                onChange={setBrushId}
                options={BRUSH_PRESETS.map((b, i) => ({ value: b.id, label: `${i + 1}. ${b.name}` }))}
                title="Brush preset (1-8)"
                className="w-auto min-w-[122px]"
              />
              <label className="flex items-center gap-1.5 text-[10px] text-white/45">
                Size
                <input type="range" min={1} max={200} value={Math.min(200, brushSize)} onChange={(e) => setBrushSize(Number(e.target.value))} className="ds-range w-24" />
                <span className="w-7 font-mono text-[10px] text-white/65">{brushSize}</span>
              </label>
              <label className="hidden items-center gap-1.5 text-[10px] text-white/45 md:flex">
                Opacity
                <input type="range" min={0.05} max={1} step={0.05} value={brushOpacity} onChange={(e) => setBrushOpacity(Number(e.target.value))} className="ds-range w-20" />
                <span className="w-8 font-mono text-[10px] text-white/65">{Math.round(brushOpacity * 100)}%</span>
              </label>
              <div className="flex items-center gap-1">
                {(["off", "x", "y", "xy"] as SymmetryMode[]).map((s) => (
                  <button key={s} type="button" title={`Symmetry: ${s}`} onClick={() => setSymmetry(s)} className={chipBtn + (symmetry === s ? " !border-[#ff8a4c]/60 !bg-[#ff8a4c]/15 !text-[#ffd0ae]" : "")}>
                    {s === "off" ? "Off" : s.toUpperCase()}
                  </button>
                ))}
              </div>
              <button type="button" title="Use pen pressure" onClick={() => setPressureOn((v) => !v)} className={chipBtn + (pressureOn ? " !border-[#ff8a4c]/60 !bg-[#ff8a4c]/15 !text-[#ffd0ae]" : "")}>
                Pressure
              </button>
              {tool === "fill" && (
                <label className="flex items-center gap-1.5 text-[10px] text-white/45">
                  Tolerance
                  <input type="range" min={0} max={100} value={tolerance} onChange={(e) => setTolerance(Number(e.target.value))} className="ds-range w-20" />
                  <span className="w-6 font-mono text-[10px] text-white/65">{tolerance}</span>
                </label>
              )}
              {tool === "gradient" && (
                <StudioSelect
                  value={gradientType}
                  onChange={(v) => setGradientType(v as "linear" | "radial")}
                  options={[
                    { value: "linear", label: "Linear gradient" },
                    { value: "radial", label: "Radial gradient" },
                  ]}
                  title="Gradient type"
                  className="w-auto min-w-[128px]"
                />
              )}
            </>
          )}
          {hasRasterTool && hasSelection && (
            <div className="flex items-center gap-1">
              <button type="button" title="Fill selection with the foreground color" onClick={fillSelectedPixels} className={chipBtn}>Fill</button>
              <button type="button" title="Clear selected pixels" onClick={clearSelectedPixels} className={chipBtn}>Clear</button>
              <button type="button" title="Copy selection (Ctrl C)" onClick={copySelection} className={chipBtn}>Copy</button>
              <button type="button" title="Cut selection (Ctrl X)" onClick={cutSelection} className={chipBtn}>Cut</button>
              <button type="button" title="Paste image or pixels (Ctrl V)" onClick={pasteInternal} className={chipBtn}>Paste</button>
              <button type="button" title="Deselect (Esc)" onClick={deselectAll} className={chipBtn}>Deselect</button>
            </div>
          )}
          {shapeOptsVisible && (
            <>
              {tool === "shape" && (
                <StudioSelect
                  value={shapeKind}
                  onChange={(v) => setShapeKind(v as ShapeKind)}
                  options={SHAPE_KINDS.map((s) => ({ value: s.id, label: s.label }))}
                  title="Shape"
                  className="w-auto min-w-[108px]"
                />
              )}
              {!(mode === "whiteboard" && (tool === "line" || tool === "arrow" || tool === "curved-arrow" || tool === "elbow-arrow")) && (
                <StudioSelect
                  value={shapeFill}
                  onChange={(v) => setShapeFill(v as "fill" | "stroke")}
                  options={[
                    { value: "fill", label: "Fill" },
                    { value: "stroke", label: "Outline" },
                  ]}
                  title="Shape style"
                  className="w-auto min-w-[92px]"
                />
              )}
              <label className="flex items-center gap-1.5 text-[10px] text-white/45">
                Stroke
                <input type="range" min={1} max={40} value={shapeStrokeWidth} onChange={(e) => setShapeStrokeWidth(Number(e.target.value))} className="ds-range w-20" />
                <span className="w-6 font-mono text-[10px] text-white/65">{shapeStrokeWidth}</span>
              </label>
              {tool === "shape" && (shapeKind === "rect" || shapeKind === "roundRect") && (
                <label className="flex items-center gap-1.5 text-[10px] text-white/45">
                  Radius
                  <input type="range" min={0} max={120} value={shapeRadius} onChange={(e) => setShapeRadius(Number(e.target.value))} className="ds-range w-16" />
                  <span className="w-6 font-mono text-[10px] text-white/65">{shapeRadius}</span>
                </label>
              )}
            </>
          )}
          {mode === "whiteboard" && tool === "sticky" && (
            <div className="flex items-center gap-1">
              {STICKY_COLORS.map((c) => (
                <button key={c} type="button" title="Note color" onClick={() => setStickyColor(c)} className={"h-5 w-5 rounded-md border transition " + (stickyColor === c ? "border-white" : "border-white/15")} style={{ background: c }} />
              ))}
            </div>
          )}
          {(mode === "whiteboard" || mode === "comic") && (
            <button type="button" title="Snap to grid and alignment guides" onClick={() => setSnap((v) => !v)} className={chipBtn + (snap ? " !border-[#ff8a4c]/60 !bg-[#ff8a4c]/15 !text-[#ffd0ae]" : "")}>
              Snap
            </button>
          )}
          {mode === "whiteboard" && !focusMode && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button type="button" aria-pressed={tool === "elbow-arrow"} className={chipBtn + (tool === "elbow-arrow" ? " !border-[#ff8a4c]/60 !bg-[#ff8a4c]/15 !text-[#ffd0ae]" : "")} onClick={() => setTool("elbow-arrow")}>
                <CornerDownRight className="h-3.5 w-3.5" /> Elbow arrow
              </button>
              <button type="button" aria-pressed={tool === "curved-arrow"} className={chipBtn + (tool === "curved-arrow" ? " !border-[#ff8a4c]/60 !bg-[#ff8a4c]/15 !text-[#ffd0ae]" : "")} onClick={() => setTool("curved-arrow")}>
                <Spline className="h-3.5 w-3.5" /> Curved arrow
              </button>
              <button type="button" className={chipBtn} onClick={() => setBoardPanel("find")}>Find</button>
              <button type="button" className={chipBtn} onClick={() => setBoardPanel("library")}>Library</button>
              <button type="button" className={chipBtn} onClick={() => setBoardPanel("diagram")}>Import diagram</button>
              <button type="button" className={chipBtn} onClick={() => boardImageInputRef.current?.click()}>Image</button>
              <button type="button" className={chipBtn} onClick={() => setBoardPanel("share")}>Share</button>
              <button type="button" className={chipBtn} onClick={() => setBoardPanel("export")}>Export board</button>
              <button type="button" className={chipBtn} onClick={() => presentBoardFrame()}>Present</button>
            </div>
          )}
          {mode === "whiteboard" && (
            <button type="button" title="Keep the current drawing tool active after creating a shape" aria-pressed={toolLocked} onClick={() => setToolLocked((v) => !v)} className={chipBtn + (toolLocked ? " !border-[#ff8a4c]/60 !bg-[#ff8a4c]/15 !text-[#ffd0ae]" : "")}>
              <Lock className="h-3.5 w-3.5" /> Lock tool
            </button>
          )}
          {mode === "photo" && tool === "crop" && (
            <>
              <button type="button" disabled={!cropRect} onClick={applyCrop} className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#ff8a4c] px-2.5 text-[11px] font-bold text-[#1a0d04] transition hover:bg-[#ffa06c] disabled:opacity-30">
                <Check className="h-3.5 w-3.5" /> Apply crop
              </button>
              <button type="button" disabled={!cropRect} onClick={() => { setCropRect(null); bump(); scheduleRender(); }} className={chipBtn}>
                Cancel
              </button>
              <span className="text-[10px] text-white/35">Drag on the photo to mark the crop area.</span>
            </>
          )}
          {mode === "vector" && tool === "pen" && <span className="text-[10px] text-white/35">Click to add points. Drag for curves. Enter finishes. Click the first point to close.</span>}
          {mode === "pixel" && (
            <>
              <div className="flex items-center gap-1">
                {(["off", "x", "y", "xy"] as SymmetryMode[]).map((s) => (
                  <button key={s} type="button" title={`Mirror: ${s}`} onClick={() => setPixelMirror(s)} className={chipBtn + (pixelMirror === s ? " !border-[#ff8a4c]/60 !bg-[#ff8a4c]/15 !text-[#ffd0ae]" : "")}>
                    {s === "off" ? "No mirror" : "Mirror " + s.toUpperCase()}
                  </button>
                ))}
              </div>
              <span className="text-[10px] text-white/35">Pencil size {pixelSize}px · zoom in for single pixels</span>
            </>
          )}
          <div className="ml-auto flex items-center gap-1.5">
            {autosave !== "idle" && (
              <span className="hidden items-center gap-1.5 font-mono text-[10px] text-white/35 sm:flex">
                {autosave === "saving" ? <Loader2 className="h-3 w-3 animate-spin" /> : autosave === "saved" ? <Check className="h-3 w-3 text-emerald-400" /> : <AlertTriangle className="h-3 w-3 text-rose-400" />}
                {autosave === "saving" ? "Saving…" : autosave === "saved" ? "Saved" : "Autosave failed"}
              </span>
            )}
            <button type="button" onClick={() => setModal("commands")} className="hidden h-7 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.02] px-2 font-mono text-[10px] text-white/45 transition hover:border-white/25 hover:text-white md:inline-flex">
              Commands <span className="rounded border border-white/10 px-1 text-[9px]">Ctrl K</span>
            </button>
          </div>
        </div>
      )}

      {/* Main area */}
      <div className="relative flex min-h-0 flex-1">
        {showLeft && !focusMode && !presentFrame && (
          <aside className="ds-side-left ds-panel ds-scroll flex flex-col items-center gap-1 overflow-y-auto border-r py-2">
            {MODE_TOOLS[mode].map((t) => (
              <IconButton key={t.id} title={`${t.label} (${t.key.toUpperCase()})`} active={tool === t.id} onClick={() => setTool(t.id)} className="h-9 w-9">
                <t.icon className="h-4 w-4" />
              </IconButton>
            ))}
            <div className="my-1 h-px w-6 bg-white/[0.08]" />
            {mode !== "pixel" && (
              <IconButton title="Undo" onClick={undo} disabled={!undoEntry} className="h-9 w-9">
                <Undo2 className="h-4 w-4" />
              </IconButton>
            )}
          </aside>
        )}

        <div ref={wrapRef} className="relative min-w-0 flex-1 overflow-hidden bg-[#07090d]">
          <canvas
            ref={canvasRef}
            className="ds-canvas"
            tabIndex={0}
            aria-label="Drawing canvas"
            onPointerDown={onCanvasPointerDown}
            onPointerMove={onCanvasPointerMove}
            onPointerUp={(e) => onCanvasPointerUp(e)}
            onPointerLeave={() => {
              if (hoverRef.current) {
                hoverRef.current = null;
                scheduleRender();
              }
              if (canvasRef.current) canvasRef.current.style.cursor = "";
            }}
            onPointerCancel={(e) => onCanvasPointerUp(e, true)}
            onDoubleClick={onDoubleClick}
            onContextMenu={(e) => e.preventDefault()}
          />
          {presentFrame && <div className="absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-white/15 bg-[#11141b] px-3 py-2 text-white shadow-xl">
            <button type="button" className={chipBtn} onClick={() => stepBoardFrame(-1)}>Previous</button>
            <span className="whitespace-nowrap text-xs">{doc.objects.filter((o) => o.type === "frame" && o.visible !== false).findIndex((o) => o.id === presentFrame) + 1} / {doc.objects.filter((o) => o.type === "frame" && o.visible !== false).length}</span>
            <button type="button" className={chipBtn} onClick={() => stepBoardFrame(1)}>Next</button>
            <button type="button" className={chipBtn} onClick={() => setPresentFrame(null)}>Exit</button>
          </div>}
          {showRulers && !focusMode && !presentFrame && (
            <>
              <canvas ref={topRulerRef} className="pointer-events-none absolute left-0 top-0" style={{ width: "100%", height: 20 }} />
              <canvas ref={leftRulerRef} className="pointer-events-none absolute left-0 top-0" style={{ width: 20, height: "100%" }} />
            </>
          )}
          {textEdit &&
            (() => {
              const obj = doc.objects.find((o) => o.id === textEdit.id);
              if (!obj) return null;
              const v = viewRef.current;
              const box = obj.type === "line" || obj.type === "arrow" ? connectorLabelBox(obj, resolveConnector(obj, doc.objects)) : obj;
              return (
                <textarea
                  key={textEdit.id}
                  ref={(el) => {
                    if (el && document.activeElement !== el) {
                      el.focus();
                      el.select();
                    }
                  }}
                  value={textEdit.value}
                  onChange={(e) => {
                    const value = e.target.value;
                    updateTextEdit({ ...textEdit, value });
                    const live = doc.objects.find((o) => o.id === textEdit.id);
                    if (live) {
                      live.text = value;
                      if (!textEdit.fixedBox && value.trim() !== "") autoSizeTextObject(live);
                      scheduleRender();
                    }
                  }}
                  onBlur={() => commitTextEdit(false)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      e.preventDefault();
                      e.stopPropagation();
                      commitTextEdit(true);
                    } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                      e.preventDefault();
                      e.stopPropagation();
                      commitTextEdit(false);
                    }
                  }}
                  placeholder="Type text…"
                  spellCheck={false}
                  className="ds-textarea"
                  style={{
                    left: obj.type === "line" || obj.type === "arrow"
                      ? v.x + (box.x + box.w / 2) * v.zoom - Math.max(160, box.w * v.zoom + 28) / 2
                      : v.x + obj.x * v.zoom,
                    top: v.y + box.y * v.zoom,
                    width: Math.max(160, box.w * v.zoom + 28),
                    height: Math.max(36, box.h * v.zoom + 8),
                    fontSize: Math.max(10, (obj.fontSize ?? 24) * v.zoom),
                    fontFamily: obj.fontFamily || "Manrope",
                    fontWeight: obj.bold ? 700 : 400,
                    fontStyle: obj.italic ? "italic" : "normal",
                    color: obj.type === "text" ? obj.textColor || "#ffffff" : "#111827",
                    textAlign: obj.align ?? "left",
                  }}
                />
              );
            })()}

          {focusMode && (
            <button ref={focusExitRef} type="button" onClick={() => setFocusMode(false)} className="ds-glass absolute right-3 top-8 z-30 inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-[11px] font-semibold text-white/70 transition hover:border-white/30 hover:text-white">
              <X className="h-3.5 w-3.5" /> Exit focus mode
            </button>
          )}

          {lineDraftRef.current && (
            <div className="ds-glass absolute bottom-3 left-1/2 z-30 flex max-w-[95%] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-xl border border-white/15 px-3 py-2 text-[11px] text-white/80 shadow-xl">
              <span>Click to add points</span>
              <button type="button" className={chipBtn} disabled={lineDraftRef.current.points.length < 2} onClick={() => finishLineDraft(false)}>Finish</button>
              <button type="button" className={chipBtn} onClick={() => { lineDraftRef.current = null; bump(); scheduleRender(); }}>Cancel</button>
            </div>
          )}

          <div className="pointer-events-none absolute bottom-3 left-1/2 z-30 flex -translate-x-1/2 flex-col items-center gap-1.5">
            {toasts.map((t) => (
              <div
                key={t.id}
                className={
                  "ds-toast ds-glass pointer-events-auto rounded-full border px-3.5 py-1.5 text-[11px] font-medium shadow-xl " +
                  (t.kind === "error" ? "border-rose-400/40 text-rose-200" : t.kind === "success" ? "border-emerald-400/40 text-emerald-200" : "border-white/15 text-white/85")
                }
              >
                {t.text}
              </div>
            ))}
          </div>
        </div>

        {sidebarOpen && !focusMode && !presentFrame && (
          <button type="button" aria-label="Close side panel" className="ds-panel-backdrop" onClick={() => setShowRight(false)} />
        )}
        {sidebarOpen && !focusMode && !presentFrame && (
          <aside className="ds-side-right ds-panel ds-scroll flex flex-col overflow-y-auto border-l">
            <button type="button" className="ds-panel-close" onClick={() => setShowRight(false)}><X className="h-4 w-4" /> Close panel</button>
            <Section title="Color" badge={fg.toUpperCase()}>
              <div className="flex items-center gap-2">
                <div className="h-10 w-10 shrink-0 rounded-xl border border-white/20 shadow-inner" style={{ background: fg }} />
                <input value={hexInput} onChange={(e) => handleHexChange(e.target.value)} placeholder="#ff8a4c" spellCheck={false} className={smallInput + " font-mono uppercase"} />
                <input
                  type="color"
                  title="Native color picker"
                  value={isHexColor(fg) ? fg.toLowerCase() : "#ff8a4c"}
                  onChange={(e) => chooseFg(e.target.value)}
                  className="h-10 w-10 shrink-0 cursor-pointer rounded-xl border border-white/20 bg-transparent p-0.5"
                />
                <IconButton title="Swap colors (X)" onClick={swapColors}>
                  <Shuffle className="h-4 w-4" />
                </IconButton>
              </div>
              <div>
                <span className={miniLabel}>Recent</span>
                <div className="flex flex-wrap gap-1.5">
                  {recent.map((c) => (
                    <button key={c} type="button" title={c} onClick={() => chooseFg(c)} className="h-5 w-5 rounded-md border border-white/15 transition hover:scale-110" style={{ background: c }} />
                  ))}
                </div>
              </div>
              <div>
                <span className={miniLabel}>Harmony</span>
                <div className="space-y-1.5">
                  {harmonySwatches().map((row) => (
                    <div key={row.label} className="flex items-center gap-2">
                      <span className="w-16 font-mono text-[9px] uppercase tracking-wider text-white/35">{row.label}</span>
                      <div className="flex gap-1">
                        {row.colors.map((c, i) => (
                          <button key={`${c}-${i}`} type="button" title={c} onClick={() => chooseFg(c)} className="h-5 w-5 rounded-md border border-white/15 transition hover:scale-110" style={{ background: c }} />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <span className={miniLabel}>Palette</span>
                <div className="grid grid-cols-8 gap-1.5">
                  {DEFAULT_PALETTE.map((c) => (
                    <button key={c} type="button" title={c} onClick={() => chooseFg(c)} className={"aspect-square rounded-md border transition hover:scale-110 " + (fg.toLowerCase() === c.toLowerCase() ? "border-white" : "border-white/10")} style={{ background: c }} />
                  ))}
                </div>
              </div>
            </Section>

            {mode === "photo" && (
              <Section title="Photo adjust" badge={isPhotoDefault(photo) ? "" : "Edited"}>
                <div className="space-y-2.5">
                  {PHOTO_SLIDERS.map((s) => (
                    <SliderRow key={s.key} label={s.label} value={Number(photo[s.key])} min={s.min} max={s.max} step={s.step ?? 1} onChange={(value) => updatePhoto({ [s.key]: value })} />
                  ))}
                </div>
                <div>
                  <span className={miniLabel}>Filters</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {FILTER_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => updatePhoto({ ...defaultPhotoAdjust(), ...preset.adjust })}
                        className="rounded-lg border border-white/10 bg-white/[0.02] px-2 py-1.5 text-left text-[10px] font-semibold text-white/65 transition hover:border-[#ff8a4c]/50 hover:text-white"
                      >
                        {preset.name}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button type="button" onClick={applyPhotoToLayer} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#ff8a4c] px-2 py-2 text-[11px] font-bold text-[#1a0d04] transition hover:bg-[#ffa06c]">
                    <Check className="h-3.5 w-3.5" /> Apply to layer
                  </button>
                  <button type="button" onClick={() => updatePhoto(defaultPhotoAdjust())} className={chipBtn + " justify-center !py-2"}>
                    <RotateCw className="h-3.5 w-3.5" /> Reset
                  </button>
                </div>
              </Section>
            )}

            {mode === "paint" && (
              <Section title="Brushes" badge={BRUSH_PRESETS.find((b) => b.id === brushId)?.name}>
                <div className="space-y-2.5">
                  <SliderRow label="Size" value={brushSize} min={1} max={400} onChange={setBrushSize} display={`${brushSize}px`} />
                  <SliderRow label="Opacity" value={brushOpacity} min={0.05} max={1} step={0.05} onChange={setBrushOpacity} display={`${Math.round(brushOpacity * 100)}%`} />
                  {tool === "fill" && <SliderRow label="Tolerance" value={tolerance} min={0} max={100} onChange={setTolerance} />}
                  {shapeOptsVisible && tool === "shape" && (shapeKind === "roundRect" || shapeKind === "rect") && <SliderRow label="Corner radius" value={shapeRadius} min={0} max={120} onChange={setShapeRadius} />}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {BRUSH_PRESETS.map((b, i) => (
                    <button key={b.id} type="button" onClick={() => { setBrushId(b.id); setTool("brush"); }} className={"rounded-lg border px-2 py-1.5 text-left text-[10px] font-semibold transition " + (brushId === b.id ? "border-[#ff8a4c]/60 bg-[#ff8a4c]/15 text-[#ffd0ae]" : "border-white/10 bg-white/[0.02] text-white/60 hover:border-white/25 hover:text-white")}>
                      <span className="mr-1 font-mono text-[9px] text-white/30">{i + 1}</span>
                      {b.name}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(["off", "x", "y", "xy"] as SymmetryMode[]).map((s) => (
                    <button key={s} type="button" onClick={() => setSymmetry(s)} className={chipBtn + (symmetry === s ? " !border-[#ff8a4c]/60 !bg-[#ff8a4c]/15 !text-[#ffd0ae]" : "")}>
                      Symmetry {s === "off" ? "off" : s.toUpperCase()}
                    </button>
                  ))}
                  <button type="button" onClick={() => setPressureOn((v) => !v)} className={chipBtn + (pressureOn ? " !border-[#ff8a4c]/60 !bg-[#ff8a4c]/15 !text-[#ffd0ae]" : "")}>
                    Pressure {pressureOn ? "on" : "off"}
                  </button>
                </div>
              </Section>
            )}

            {mode === "pixel" && (
              <Section title="Pixel palette" badge={`${paletteColors.length} colors`}>
                <SliderRow label="Pencil size" value={pixelSize} min={1} max={8} onChange={setPixelSize} display={`${pixelSize}px`} />
                <div className="grid grid-cols-8 gap-1.5">
                  {paletteColors.map((c, i) => (
                    <button key={`${c}-${i}`} type="button" title={c} onClick={() => chooseFg(c)} className={"aspect-square rounded-md border transition hover:scale-110 " + (fg.toLowerCase() === c.toLowerCase() ? "border-white" : "border-white/10")} style={{ background: c }} />
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button type="button" onClick={paletteFromFrame} className={chipBtn + " justify-center"}>
                    <Palette className="h-3.5 w-3.5" /> From frame
                  </button>
                  <button type="button" onClick={() => setPaletteColors(DEFAULT_PALETTE)} className={chipBtn + " justify-center"}>
                    <RotateCw className="h-3.5 w-3.5" /> Reset
                  </button>
                </div>
                <p className="text-[10px] leading-relaxed text-white/35">Click a swatch to set the draw color. The palette is taken from the current frame.</p>
              </Section>
            )}

            {mode !== "pixel" && mode !== "photo" &&
              (() => {
                const selObjs = doc.objects.filter((o) => selectedIds.includes(o.id));
                if (selObjs.length === 0) return null;
                const single = selObjs.length === 1 ? selObjs[0] : null;
                const patch = (p: Partial<VecObject>, key: string, label = "Edit object") => updateSelectedObject(p, key, label);
                return (
                  <>
                    <Section title="Selection" badge={`${selObjs.length} object${selObjs.length === 1 ? "" : "s"}`}>
                      {single && (
                        <>
                          <div className="space-y-2.5">
                            <SliderRow label="Opacity" value={Math.round((single.opacity ?? 1) * 100)} min={0} max={100} onChange={(v) => patch({ opacity: v / 100 }, "opacity")} display={`${Math.round((single.opacity ?? 1) * 100)}%`} />
                            {single.type !== "line" && single.type !== "arrow" && <SliderRow label="Rotation" value={Math.round(single.rotation ?? 0)} min={-180} max={180} onChange={(v) => patch({ rotation: v }, "rotation")} display={`${Math.round(single.rotation ?? 0)}°`} />}
                          </div>
                          {(single.type === "line" || single.type === "arrow") && (
                            <div className="space-y-2.5 rounded-xl border border-white/10 bg-black/20 p-3">
                              <span className={miniLabel}>Line and arrow</span>
                              <div className="block">
                                <span className={miniLabel}>Route</span>
                                <StudioSelect
                                  value={isElbow(single) ? "elbow" : single.bends?.length && single.route !== "curved" ? "custom" : single.route ?? "straight"}
                                  onChange={(v) => { if (v !== "custom") patch({ route: v as ConnectorRoute, bends: [], elbowFixed: undefined }, "route", "Change line route"); }}
                                  options={[
                                    { value: "straight", label: "Straight" },
                                    { value: "elbow", label: "Elbow, automatic" },
                                    { value: "curved", label: "Curved" },
                                    ...(single.bends?.length ? [{ value: "custom", label: "Custom points" }] : []),
                                  ]}
                                  title="Line route"
                                  className="w-full"
                                />
                                <button type="button" className={chipBtn + " mt-2 w-full"} aria-pressed={single.route === "curved"}
                                  onClick={() => patch({ route: "curved", bends: [], elbowFixed: undefined }, "route", "Make line curved")}>
                                  <Spline className="h-3.5 w-3.5" /> Make curved
                                </button>
                                {isElbow(single) && single.elbowFixed && <button type="button" className={chipBtn + " mt-2 w-full"}
                                  onClick={() => patch({ elbowFixed: undefined }, "route", "Reset elbow routing")}>Reset automatic routing</button>}
                              </div>
                              {(["start", "end"] as const).map((end) => (
                                <label key={end} className="block">
                                  <span className={miniLabel}>{end === "start" ? "Start arrowhead" : "End arrowhead"}</span>
                                  <StudioSelect
                                    value={connectorHead(single, end === "start")}
                                    onChange={(v) => patch(end === "start" ? { startHead: v as Arrowhead } : { endHead: v as Arrowhead }, end + "Head", "Change arrowhead")}
                                    options={[
                                      { value: "none", label: "None" }, { value: "arrow", label: "Open arrow" },
                                      { value: "triangle", label: "Triangle" }, { value: "dot", label: "Dot" }, { value: "bar", label: "Bar" },
                                    ]}
                                    title={end + " arrowhead"}
                                    className="w-full"
                                  />
                                </label>
                              ))}
                              {single.text && <label className="flex items-center gap-2 text-[11px] text-white/60">
                                Label background
                                <input type="color" value={isHexColor(single.labelBackground || "") ? single.labelBackground : "#ffffff"} onChange={(e) => patch({ labelBackground: e.target.value }, "labelBackground")} className="h-7 w-9 cursor-pointer rounded-lg border border-white/15 bg-transparent" />
                              </label>}
                              <div className="flex flex-wrap gap-1.5">
                                <button type="button" className={chipBtn} onClick={() => reverseConnector(single)}>Reverse direction</button>
                                <button type="button" className={chipBtn} onClick={() => continueConnector(single)}>Continue from end</button>
                                <button type="button" className={chipBtn} onClick={() => { openTextEdit(single, false, JSON.stringify(doc.objects)); if (window.innerWidth <= 860) setShowRight(false); bump(); scheduleRender(); }}>Edit label</button>
                              </div>
                              <p className="text-[10px] leading-relaxed text-white/45">Drag a point to edit the line. Drag a small midpoint to add a bend. Alt click a bend to remove it. Hold Shift to snap angles.</p>
                            </div>
                          )}
                          {single.type !== "line" && single.type !== "arrow" && <div className="grid grid-cols-4 gap-1.5">
                            {(["x", "y", "w", "h"] as const).map((k) => (
                              <label key={k} className="block">
                                <span className={miniLabel}>{k.toUpperCase()}</span>
                                <input
                                  type="number"
                                  value={Math.round(single[k])}
                                  onChange={(e) => patch({ [k]: Number(e.target.value) || 0 }, k, "Resize object")}
                                  className={smallInput + " ds-num !px-1.5"}
                                />
                              </label>
                            ))}
                          </div>}
                        </>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <label className="flex items-center gap-1.5 text-[10px] text-white/45">
                          Fill
                          <input type="color" value={single && single.fill !== "none" && isHexColor(single.fill) ? single.fill : "#ffffff"} onChange={(e) => patch({ fill: e.target.value }, "fill")} className="h-7 w-9 cursor-pointer rounded-lg border border-white/15 bg-transparent" />
                        </label>
                        <label className="flex items-center gap-1.5 text-[10px] text-white/45">
                          Stroke
                          <input type="color" value={single && isHexColor(single.stroke) ? single.stroke : fg} onChange={(e) => patch({ stroke: e.target.value }, "stroke")} className="h-7 w-9 cursor-pointer rounded-lg border border-white/15 bg-transparent" />
                        </label>
                        <button type="button" onClick={() => patch({ fill: "none" }, "nofill")} className={chipBtn}>
                          No fill
                        </button>
                        <button type="button" onClick={() => patch({ stroke: "none" }, "nostroke")} className={chipBtn}>
                          No stroke
                        </button>
                      </div>
                      {single && (
                        <>
                          {(single.type === "rect" || single.type === "roundRect") && (
                            <SliderRow label="Corner radius" value={Math.round(single.radius ?? 0)} min={0} max={120} onChange={(v) => patch({ radius: v }, "radius", "Corner radius")} />
                          )}
                          <SliderRow label="Stroke width" value={Math.round(single.strokeWidth ?? 2)} min={0} max={40} onChange={(v) => patch({ strokeWidth: v }, "strokeWidth")} display={`${Math.round(single.strokeWidth ?? 2)}px`} />
                          {mode === "whiteboard" && ["rect", "roundRect", "ellipse", "diamond", "triangle", "star"].includes(single.type) && <SliderRow label="Sketch roughness" value={single.roughness ?? 0} min={0} max={3} onChange={(v) => patch({ roughness: v }, "roughness")} />}
                          {single.type === "image" && (() => {
                            const crop = single.imageCrop ?? { x: 0, y: 0, w: 1, h: 1 };
                            const edges = { Left: crop.x, Top: crop.y, Right: 1 - crop.x - crop.w, Bottom: 1 - crop.y - crop.h };
                            return <div className="space-y-1.5">
                              <span className={miniLabel}>Image crop</span>
                              {(["Left", "Top", "Right", "Bottom"] as const).map((edge) => <SliderRow key={edge} label={edge} min={0} max={90} value={Math.round(edges[edge] * 100)} onChange={(v) => {
                                const next = { ...crop };
                                const right = 1 - crop.x - crop.w, bottom = 1 - crop.y - crop.h;
                                if (edge === "Left") { next.x = Math.min(v / 100, 0.95 - right); next.w = 1 - next.x - right; }
                                if (edge === "Right") next.w = Math.max(0.05, 1 - crop.x - v / 100);
                                if (edge === "Top") { next.y = Math.min(v / 100, 0.95 - bottom); next.h = 1 - next.y - bottom; }
                                if (edge === "Bottom") next.h = Math.max(0.05, 1 - crop.y - v / 100);
                                patch({ imageCrop: next }, "crop-" + edge, "Crop image");
                              }} />)}
                              <button type="button" className={chipBtn} onClick={() => patch({ imageCrop: undefined }, "crop-reset", "Reset crop")}>Reset crop</button>
                            </div>;
                          })()}
                          <label className="block">
                            <span className={miniLabel}>Stroke style</span>
                            <StudioSelect
                              value={single.lineStyle ?? (single.dashed ? "dashed" : "solid")}
                              onChange={(v) => patch({ lineStyle: v as VecObject["lineStyle"] }, "lineStyle", "Change stroke style")}
                              options={[{ value: "solid", label: "Solid" }, { value: "dashed", label: "Dashed" }, { value: "dotted", label: "Dotted" }]}
                              title="Stroke style"
                              className="w-full"
                            />
                          </label>
                          {single.type !== "line" && single.type !== "arrow" && (
                            <label className="block">
                              <span className={miniLabel}>Fill style</span>
                              <StudioSelect
                                value={single.fillStyle ?? "solid"}
                                onChange={(v) => patch({ fillStyle: v as VecObject["fillStyle"] }, "fillStyle", "Change fill style")}
                                options={[{ value: "solid", label: "Solid" }, { value: "hachure", label: "Hachure" }, { value: "crosshatch", label: "Cross hatch" }]}
                                title="Fill style"
                                className="w-full"
                              />
                            </label>
                          )}
                        </>
                      )}
                      {(single?.type === "text" || single?.type === "sticky" || single?.type === "bubble" || single?.type === "thought" || single?.type === "caption" || (single?.text && single.text.length > 0)) && single && (
                        <div className="space-y-2">
                          <div className="grid grid-cols-2 gap-1.5">
                            <label className="block">
                              <span className={miniLabel}>Font</span>
                              <StudioSelect
                                value={single.fontFamily || "Manrope"}
                                onChange={(v) => patch({ fontFamily: v }, "font")}
                                options={FONT_FAMILIES.map((f) => ({ value: f, label: f }))}
                                title="Font family"
                                className="w-full"
                              />
                            </label>
                            <label className="block">
                              <span className={miniLabel}>Font size</span>
                              <input type="number" min={6} max={400} value={Math.round(single.fontSize ?? 24)} onChange={(e) => patch({ fontSize: clamp(Number(e.target.value) || 12, 6, 400) }, "fontSize")} className={smallInput + " ds-num"} />
                            </label>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                        {selObjs.length > 1 && <button type="button" className={chipBtn} onClick={() => groupSelection()}>Group</button>}
                        {selObjs.some((o) => o.groupId) && <button type="button" className={chipBtn} onClick={() => groupSelection(true)}>Ungroup</button>}
                        <button type="button" className={chipBtn} title="Copy style (Ctrl/⌘ Alt C)" onClick={copyObjectStyle}>Copy style</button>
                        <button type="button" className={chipBtn} title="Paste style (Ctrl/⌘ Alt V)" disabled={!hasCopiedStyle} onClick={pasteObjectStyle}>Paste style</button>
                        <button type="button" className={chipBtn} onClick={lockSelection}><Lock className="h-3 w-3" /> Lock</button>
                            <button type="button" title="Bold" onClick={() => patch({ bold: !single.bold }, "bold")} className={chipBtn + (single.bold ? " !border-[#ff8a4c]/60 !bg-[#ff8a4c]/15 !text-[#ffd0ae]" : "")}>
                              <Bold className="h-3.5 w-3.5" /> Bold
                            </button>
                            <button type="button" title="Italic" onClick={() => patch({ italic: !single.italic }, "italic")} className={chipBtn + (single.italic ? " !border-[#ff8a4c]/60 !bg-[#ff8a4c]/15 !text-[#ffd0ae]" : "")}>
                              <Italic className="h-3.5 w-3.5" /> Italic
                            </button>
                            <StudioSelect
                              value={single.align ?? "left"}
                              onChange={(v) => patch({ align: v as "left" | "center" | "right" }, "align")}
                              options={[
                                { value: "left", label: "Left" },
                                { value: "center", label: "Center" },
                                { value: "right", label: "Right" },
                              ]}
                              title="Text align"
                              className="w-auto min-w-[88px]"
                            />
                            <button type="button" title="Use current color for text" onClick={() => patch({ textColor: fg }, "textColor")} className={chipBtn}>
                              <span className="h-3 w-3 rounded-full border border-white/40" style={{ background: fg }} /> Text color
                            </button>
                          </div>
                          <p className="text-[10px] text-white/35">Double-click the object on the canvas to edit its text.</p>
                        </div>
                      )}
                    </Section>
                    <Section title="Arrange">
                      <div className="grid grid-cols-4 gap-1.5">
                        <IconButton title="Bring to front" onClick={() => reorderObjects("front")}><BringToFront className="h-4 w-4" /></IconButton>
                        <IconButton title="Bring forward" onClick={() => reorderObjects("forward")}><ChevronUp className="h-4 w-4" /></IconButton>
                        <IconButton title="Send backward" onClick={() => reorderObjects("backward")}><ChevronDown className="h-4 w-4" /></IconButton>
                        <IconButton title="Send to back" onClick={() => reorderObjects("back")}><SendToBack className="h-4 w-4" /></IconButton>
                      </div>
                      <div className="grid grid-cols-6 gap-1.5">
                        <IconButton title="Align left" onClick={() => alignSelection("left")}><AlignLeft className="h-4 w-4" /></IconButton>
                        <IconButton title="Center horizontally" onClick={() => alignSelection("hcenter")}><AlignCenter className="h-4 w-4" /></IconButton>
                        <IconButton title="Align right" onClick={() => alignSelection("right")}><AlignRight className="h-4 w-4" /></IconButton>
                        <IconButton title="Align top" onClick={() => alignSelection("top")}><ChevronUp className="h-4 w-4" /></IconButton>
                        <IconButton title="Center vertically" onClick={() => alignSelection("vcenter")}><Minus className="h-4 w-4" /></IconButton>
                        <IconButton title="Align bottom" onClick={() => alignSelection("bottom")}><ChevronDown className="h-4 w-4" /></IconButton>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        <button type="button" title="Distribute horizontally" onClick={() => distributeSelection("h")} className={chipBtn + " justify-center"}>Dist H</button>
                        <button type="button" title="Distribute vertically" onClick={() => distributeSelection("v")} className={chipBtn + " justify-center"}>Dist V</button>
                        <button type="button" title="Flip horizontally" onClick={() => flipSelection(true)} className={chipBtn + " justify-center"}>
                          <FlipHorizontal className="h-3.5 w-3.5" /> H
                        </button>
                        <button type="button" title="Flip vertically" onClick={() => flipSelection(false)} className={chipBtn + " justify-center"}>
                          <FlipVertical className="h-3.5 w-3.5" /> V
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button type="button" onClick={duplicateObjects} className={chipBtn + " justify-center !py-2"}>
                          <Copy className="h-3.5 w-3.5" /> Duplicate
                        </button>
                        <button type="button" onClick={() => deleteObjects(selectedIds)} className={chipBtn + " justify-center !py-2 !text-rose-300 hover:!border-rose-400/50"}>
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </button>
                      </div>
                    </Section>
                  </>
                );
              })()}

            {mode !== "pixel" && (
              <Section title="Layers" badge={`${doc.layers.length}`}>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" title="Add layer" onClick={addLayer} className={chipBtn}><Plus className="h-3.5 w-3.5" /> Add</button>
                  <button type="button" title="Duplicate layer" onClick={duplicateLayer} className={chipBtn}><Copy className="h-3.5 w-3.5" /> Copy</button>
                  <button type="button" title="Move layer up" onClick={() => moveLayer(1)} className={chipBtn}><ChevronUp className="h-3.5 w-3.5" /></button>
                  <button type="button" title="Move layer down" onClick={() => moveLayer(-1)} className={chipBtn}><ChevronDown className="h-3.5 w-3.5" /></button>
                  <button type="button" title="Merge down" onClick={mergeDown} className={chipBtn}>Merge</button>
                  <button type="button" title="Flatten all layers" onClick={flattenLayers} className={chipBtn}>Flatten</button>
                  <button type="button" title="Clear active layer" onClick={clearLayer} className={chipBtn}>Clear</button>
                  <button type="button" title="Delete layer" onClick={() => deleteLayer(doc.activeLayerId)} className={chipBtn + " !text-rose-300"}><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
                <div className="flex flex-col gap-1">
                  {[...doc.layers].reverse().map((layer) => {
                    const active = layer.id === doc.activeLayerId;
                    return (
                      <div key={layer.id} onClick={() => selectLayer(layer.id)} className={"flex cursor-pointer items-center gap-2 rounded-xl border px-2 py-1.5 transition " + (active ? "border-[#ff8a4c]/55 bg-[#ff8a4c]/10" : "border-white/[0.06] bg-white/[0.015] hover:border-white/15")}>
                        <LayerThumb canvas={layer.canvas} tick={tick} />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[11px] font-semibold text-white/80">{layer.name}</div>
                          <div className="font-mono text-[9px] text-white/35">{Math.round(layer.opacity * 100)}% · {layer.blend}</div>
                        </div>
                        <button type="button" title={layer.visible ? "Hide layer" : "Show layer"} onClick={(e) => { e.stopPropagation(); setLayerProps(layer.id, { visible: !layer.visible }, "Toggle layer visibility"); }} className="text-white/45 transition hover:text-white">
                          {layer.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                        </button>
                        <button type="button" title={layer.locked ? "Unlock layer" : "Lock layer"} onClick={(e) => { e.stopPropagation(); setLayerProps(layer.id, { locked: !layer.locked }, "Toggle layer lock"); }} className="text-white/45 transition hover:text-white">
                          {layer.locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    );
                  })}
                </div>
                {(() => {
                  const act = doc.layers.find((l) => l.id === doc.activeLayerId);
                  if (!act) return null;
                  return (
                    <div className="space-y-2.5 rounded-xl border border-white/[0.06] bg-black/20 p-2.5">
                      <label className="block">
                        <span className={miniLabel}>Layer name</span>
                        <input value={act.name} onChange={(e) => setLayerProps(act.id, { name: e.target.value }, "Rename layer", `layer-name-${act.id}`)} className={smallInput} />
                      </label>
                      <SliderRow label="Layer opacity" value={Math.round(act.opacity * 100)} min={0} max={100} onChange={(v) => setLayerProps(act.id, { opacity: v / 100 }, "Layer opacity", `layer-op-${act.id}`)} display={`${Math.round(act.opacity * 100)}%`} />
                      <label className="block">
                        <span className={miniLabel}>Blend mode</span>
                        <StudioSelect
                          value={act.blend}
                          onChange={(v) => setLayerProps(act.id, { blend: v as BlendMode }, "Blend mode")}
                          options={BLEND_MODES.map((b) => ({ value: b.id, label: b.label }))}
                          title="Blend mode"
                          className="w-full"
                        />
                      </label>
                    </div>
                  );
                })()}
              </Section>
            )}

            {mode !== "pixel" && mode !== "photo" && doc.objects.length > 0 && (
              <Section title="Objects" badge={`${doc.objects.length}`} defaultOpen={false}>
                <div className="ds-scroll flex max-h-56 flex-col gap-1 overflow-y-auto pr-1">
                  {[...doc.objects].reverse().map((o) => {
                    const sel = selectedIds.includes(o.id);
                    return (
                      <div
                        key={o.id}
                        onClick={() => { setSelectedIds([o.id]); bump(); scheduleRender(); }}
                        onDoubleClick={() => { setSelectedIds([o.id]); openTextEdit(o, false, JSON.stringify(doc.objects)); bump(); scheduleRender(); }}
                        className={"flex cursor-pointer items-center gap-2 rounded-lg border px-2 py-1.5 text-[11px] transition " + (sel ? "border-[#ff8a4c]/55 bg-[#ff8a4c]/10 text-white" : "border-white/[0.06] bg-white/[0.015] text-white/65 hover:border-white/15")}
                      >
                        <span className="min-w-0 flex-1 truncate">{o.name || o.type}</span>
                        <span className="font-mono text-[9px] uppercase text-white/30">{o.type}</span>
                        <button type="button" title={o.visible === false ? "Show object" : "Hide object"} onClick={(e) => { e.stopPropagation(); mutateObjects("Toggle object visibility", (objects) => { const t = objects.find((x) => x.id === o.id); if (t) t.visible = t.visible === false; }); bump(); scheduleRender(); }} className="text-white/45 transition hover:text-white">
                          {o.visible === false ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                        <button type="button" title={o.locked ? "Unlock object" : "Lock object"} onClick={(e) => { e.stopPropagation(); mutateObjects("Toggle object lock", (objects) => { const t = objects.find((x) => x.id === o.id); if (t) t.locked = !t.locked; }); bump(); scheduleRender(); }} className="text-white/45 transition hover:text-white">
                          {o.locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </Section>
            )}

            {mode === "whiteboard" && (
              <Section title="Board templates">
                <div className="grid grid-cols-3 gap-1.5">
                  <button type="button" onClick={() => applyTemplate("flowchart")} className={chipBtn + " justify-center"}><LayoutGrid className="h-3.5 w-3.5" /> Flowchart</button>
                  <button type="button" onClick={() => applyTemplate("kanban")} className={chipBtn + " justify-center"}><Layers2 className="h-3.5 w-3.5" /> Kanban</button>
                  <button type="button" onClick={() => applyTemplate("mindmap")} className={chipBtn + " justify-center"}><Shapes className="h-3.5 w-3.5" /> Mind map</button>
                </div>
                <p className="text-[10px] leading-relaxed text-white/35">Templates add editable shapes and connectors to the board. Existing objects are kept.</p>
              </Section>
            )}

            {mode === "comic" && (
              <Section title="Panel layouts">
                <div className="grid grid-cols-2 gap-1.5">
                  {([["splash", "Splash page"], ["grid2x2", "2 × 2 grid"], ["rows3", "3 rows"], ["top1bottom2", "Top + 2"], ["top2bottom1", "2 + bottom"]] as ["splash" | "grid2x2" | "rows3" | "top1bottom2" | "top2bottom1", string][]).map(([id, label]) => (
                    <button key={id} type="button" onClick={() => applyComicLayout(id)} className={chipBtn + " justify-center"}><Frame className="h-3.5 w-3.5" /> {label}</button>
                  ))}
                </div>
                <p className="text-[10px] leading-relaxed text-white/35">Panels become smart frames. Draw panels, bubbles, captions, and lettering on top.</p>
              </Section>
            )}

            {mode === "motion" && (
              <Section title="Keyframe" badge={trackId ? undefined : "Pick a track"}>
                <p className="text-[10px] leading-relaxed text-white/35">Pick a layer or object in the timeline, move the playhead, then set a keyframe. Animate X, Y, scale, rotation and opacity.</p>
                <div className="space-y-2.5">
                  <SliderRow label="X" value={kfDraft.x} min={-doc.width} max={doc.width} onChange={(v) => setKfDraft((p) => ({ ...p, x: v }))} display={`${Math.round(kfDraft.x)}px`} />
                  <SliderRow label="Y" value={kfDraft.y} min={-doc.height} max={doc.height} onChange={(v) => setKfDraft((p) => ({ ...p, y: v }))} display={`${Math.round(kfDraft.y)}px`} />
                  <SliderRow label="Scale" value={kfDraft.scale} min={0.1} max={4} step={0.05} onChange={(v) => setKfDraft((p) => ({ ...p, scale: v }))} display={`${kfDraft.scale.toFixed(2)}×`} />
                  <SliderRow label="Rotation" value={kfDraft.rotation} min={-360} max={360} onChange={(v) => setKfDraft((p) => ({ ...p, rotation: v }))} display={`${Math.round(kfDraft.rotation)}°`} />
                  <SliderRow label="Opacity" value={Math.round(kfDraft.opacity * 100)} min={0} max={100} onChange={(v) => setKfDraft((p) => ({ ...p, opacity: v / 100 }))} display={`${Math.round(kfDraft.opacity * 100)}%`} />
                </div>
                <button type="button" onClick={setKeyframe} className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#ff8a4c] px-2 py-2 text-[11px] font-bold text-[#1a0d04] transition hover:bg-[#ffa06c]">
                  <Plus className="h-3.5 w-3.5" /> Set keyframe at {playTime.toFixed(2)}s
                </button>
              </Section>
            )}

          </aside>
        )}
      </div>

      {!focusMode && mode === "pixel" && (
        <PixelTimeline
          frames={doc.pixelFrames}
          activeFrame={doc.activeFrame}
          tick={tick}
          fps={pixelFps}
          playing={pixelPlaying}
          onion={onion}
          onSelect={selectFrame}
          onAdd={() => addPixelFrame(false)}
          onDuplicate={() => addPixelFrame(true)}
          onDelete={deletePixelFrame}
          onToggleOnion={() => setOnion((v) => !v)}
          onTogglePlay={() => {
            playFrameRef.current = docRef.current!.activeFrame;
            setPixelPlaying((v) => !v);
          }}
          onFps={setPixelFps}
        />
      )}

      {!focusMode && mode === "motion" && (
        <MotionTimeline
          targets={motionTargets}
          selectedTrack={trackId}
          tracks={motion.tracks}
          duration={motion.duration}
          fps={motion.fps}
          time={playTime}
          playing={motionPlaying}
          loop={motion.loop}
          ease={motion.ease}
          onSelectTrack={(id) => setTrackId(id)}
          onTime={seekTime}
          onTogglePlay={() => {
            playTimeRef.current = playTime;
            setMotionPlaying((v) => !v);
          }}
          onToggleLoop={() => mutateMotion("Playback loop", (m) => ({ ...m, loop: !m.loop }))}
          onDuration={(seconds) => {
            const next = clamp(seconds, 0.5, 60);
            mutateMotion("Duration", (m) => ({ ...m, duration: next }));
            if (playTimeRef.current > next) seekTime(next);
          }}
          onFps={(fps) => mutateMotion("Frame rate", (m) => ({ ...m, fps: clamp(Math.round(fps), 6, 60) }))}
          onEase={(ease) => mutateMotion("Easing", (m) => ({ ...m, ease }))}
          onDeleteKeyframe={deleteKeyframe}
        />
      )}

      {/* Status bar */}
      <footer className="ds-panel flex h-7 shrink-0 items-center gap-3 overflow-hidden border-t px-3 font-mono text-[10px] text-white/40">
        <span className="hidden truncate sm:inline">{mode} · {tool}</span>
        <span>{doc.width} × {doc.height}</span>
        <span>{zoomPct}%</span>
        <span className="hidden md:inline">
          XY <span ref={coordRef}>0, 0</span>
        </span>
        {hasSelection && mode !== "pixel" && <span className="text-[#ffb488]">Raster selection active</span>}
        {selectedIds.length > 0 && <span className="text-[#ffb488]">{selectedIds.length} object{selectedIds.length === 1 ? "" : "s"} selected</span>}
        {spaceHeld && <span className="text-sky-300">Space held · drag to pan</span>}
        {mode === "pixel" && <span>frame {doc.activeFrame + 1}/{doc.pixelFrames.length}</span>}
        <span className="ml-auto hidden truncate lg:inline">
          {focusMode ? "Focus mode · Esc to exit" : "Ctrl K commands · Ctrl / shortcuts · Space pan · X swap colors"}
        </span>
      </footer>

      <input ref={imageInputRef} type="file" accept="image/*" className="hidden" onChange={onImageInput} />
      <input ref={boardImageInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => {
        const file = e.target.files?.[0]; e.target.value = "";
        if (file) void insertBoardImage(file);
      }} />
      <input ref={projectInputRef} type="file" accept=".json,application/json" className="hidden" onChange={onProjectInput} />

      {restoring && <div className="absolute inset-0 z-[90] flex items-center justify-center bg-[#0a0c10] text-sm text-white/70" role="status"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Opening studio…</div>}

      <ExportDialog
        open={modal === "export"}
        onClose={() => setModal(null)}
        mode={mode}
        width={doc.width}
        height={doc.height}
        frameCount={doc.pixelFrames.length}
        docBg={doc.bg}
        onExport={(settings) => {
          setModal(null);
          void doExport(settings);
        }}
        onCopy={(settings) => {
          setModal(null);
          void copyPng(settings);
        }}
      />
      <BoardTools panel={boardPanel} onClose={() => setBoardPanel(null)} objects={doc.objects} selectedIds={selectedIds} background={doc.bg}
        incoming={incomingBoard} onInsert={insertBoardObjects} onFocus={focusBoardObject} />
      <Modal open={exportProgress !== null} title="Exporting motion video" onClose={() => { cancelExportRef.current = true; }}>
        <div className="space-y-3">
          <div className="flex justify-between text-xs text-white/70"><span>Recording timeline</span><span>{exportProgress ?? 0}%</span></div>
          <progress className="w-full accent-orange-400" max={100} value={exportProgress ?? 0} aria-label="Video export progress" />
          <button type="button" className={chipBtn} onClick={() => { cancelExportRef.current = true; }}>Cancel export</button>
        </div>
      </Modal>
      <NewDocDialog
        open={modal === "new"}
        onClose={() => setModal(null)}
        onCreate={(width, height, bg) => {
          setModal(null);
          newDocument(width, height, bg);
        }}
      />
      <ResizeDialog
        open={modal === "resize"}
        onClose={() => setModal(null)}
        width={doc.width}
        height={doc.height}
        onApply={(width, height) => {
          setModal(null);
          resizeDocument(width, height);
        }}
      />
      <ShortcutsDialog open={modal === "shortcuts"} onClose={() => setModal(null)} />
      <CommandPalette open={modal === "commands"} onClose={() => setModal(null)} commands={paletteCommands} />
    </div>
  );
}

