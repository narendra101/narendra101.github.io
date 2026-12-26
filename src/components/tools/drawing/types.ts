export type Mode = "paint" | "photo" | "vector" | "whiteboard" | "pixel" | "comic" | "motion";

export type ToolId =
  | "select"
  | "hand"
  | "brush"
  | "eraser"
  | "blur"
  | "fill"
  | "gradient"
  | "eyedropper"
  | "shape"
  | "rect"
  | "diamond"
  | "ellipse"
  | "arrow"
  | "curved-arrow"
  | "elbow-arrow"
  | "line"
  | "text"
  | "lasso"
  | "marquee"
  | "crop"
  | "pen"
  | "sticky"
  | "connector"
  | "frame"
  | "laser"
  | "panel"
  | "bubble"
  | "thought"
  | "caption"
  | "pencil"
  | "pixel-eraser"
  | "pixel-fill"
  | "picker"
  | "pixel-line"
  | "pixel-rect"
  | "pixel-ellipse";

export type BlendMode =
  | "source-over"
  | "multiply"
  | "screen"
  | "overlay"
  | "darken"
  | "lighten"
  | "color-dodge"
  | "color-burn"
  | "hard-light"
  | "soft-light"
  | "difference"
  | "exclusion"
  | "hue"
  | "saturation"
  | "color"
  | "luminosity";

export const BLEND_MODES: { id: BlendMode; label: string }[] = [
  { id: "source-over", label: "Normal" },
  { id: "multiply", label: "Multiply" },
  { id: "screen", label: "Screen" },
  { id: "overlay", label: "Overlay" },
  { id: "darken", label: "Darken" },
  { id: "lighten", label: "Lighten" },
  { id: "color-dodge", label: "Color Dodge" },
  { id: "color-burn", label: "Color Burn" },
  { id: "hard-light", label: "Hard Light" },
  { id: "soft-light", label: "Soft Light" },
  { id: "difference", label: "Difference" },
  { id: "exclusion", label: "Exclusion" },
  { id: "hue", label: "Hue" },
  { id: "saturation", label: "Saturation" },
  { id: "color", label: "Color" },
  { id: "luminosity", label: "Luminosity" },
];

export interface PaintLayer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  opacity: number;
  blend: BlendMode;
  canvas: HTMLCanvasElement;
}

/** Path node. x, y and handles are normalized (0..1) inside the object box. */
export interface BezierNode {
  x: number;
  y: number;
  inX: number;
  inY: number;
  outX: number;
  outY: number;
}

export type ObjectType =
  | "rect"
  | "roundRect"
  | "ellipse"
  | "diamond"
  | "triangle"
  | "star"
  | "line"
  | "arrow"
  | "path"
  | "text"
  | "sticky"
  | "frame"
  | "bubble"
  | "thought"
  | "caption"
  | "image";

export type Arrowhead = "none" | "arrow" | "triangle" | "dot" | "bar";
export type ConnectorRoute = "straight" | "horizontal" | "vertical" | "curved" | "elbow";
/** Coordinates in the connector's endpoint basis, so bends follow bound shapes. */
export interface ConnectorBend { along: number; side: number }

export interface VecObject {
  id: string;
  type: ObjectType;
  name?: string;
  groupId?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  fill: string;
  stroke: string;
  strokeWidth: number;
  opacity: number;
  radius: number;
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  bold?: boolean;
  italic?: boolean;
  align?: "left" | "center" | "right";
  textColor?: string;
  nodes?: BezierNode[];
  closed?: boolean;
  startId?: string | null;
  endId?: string | null;
  /** Normalized (0..1) attach point on the start shape. */
  startNorm?: { x: number; y: number };
  /** Normalized (0..1) attach point on the end shape. */
  endNorm?: { x: number; y: number };
  arrowStart?: boolean;
  arrowEnd?: boolean;
  startHead?: Arrowhead;
  endHead?: Arrowhead;
  route?: ConnectorRoute;
  bends?: ConnectorBend[];
  /** A user-positioned orthogonal segment, retained while bound shapes move. */
  elbowFixed?: { a: { x: number; y: number }; b: { x: number; y: number } };
  lineStyle?: "solid" | "dashed" | "dotted";
  fillStyle?: "solid" | "hachure" | "crosshatch";
  labelBackground?: string;
  /** 0 keeps outlines precise. Higher values add a deterministic sketch stroke. */
  roughness?: number;
  /** Embedded PNG data, so image objects survive project saves and sharing. */
  imageData?: string;
  imageCrop?: { x: number; y: number; w: number; h: number };
  dashed?: boolean;
  visible?: boolean;
  locked?: boolean;
  points?: number;
  innerRatio?: number;
  tailX?: number;
  tailY?: number;
}

export interface StudioDoc {
  width: number;
  height: number;
  bg: string;
  /** Bottom to top. */
  layers: PaintLayer[];
  activeLayerId: string;
  objects: VecObject[];
  pixelFrames: HTMLCanvasElement[];
  activeFrame: number;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PhotoAdjust {
  exposure: number;
  brightness: number;
  contrast: number;
  saturation: number;
  hue: number;
  temperature: number;
  tint: number;
  vignette: number;
  grain: number;
  blur: number;
  invert: number;
}

export type Ease = "linear" | "easeIn" | "easeOut" | "easeInOut";

export interface Keyframe {
  t: number;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
}

export interface MotionState {
  duration: number;
  fps: number;
  loop: boolean;
  ease: Ease;
  tracks: Record<string, Keyframe[]>;
}

export const FONT_FAMILIES = [
  "Manrope",
  "Inter",
  "Georgia",
  "Arial",
  "Times New Roman",
  "JetBrains Mono",
  "Playfair Display",
];

export function defaultObject(type: ObjectType, patch: Partial<VecObject> = {}): VecObject {
  const base: VecObject = {
    id: "",
    type,
    x: 100,
    y: 100,
    w: 160,
    h: 100,
    rotation: 0,
    fill: "#ff8a4c",
    stroke: "#111827",
    strokeWidth: 2,
    opacity: 1,
    radius: 0,
  };
  switch (type) {
    case "roundRect":
      base.radius = 16;
      break;
    case "line":
      base.fill = "none";
      base.strokeWidth = 3;
      break;
    case "arrow":
      base.fill = "none";
      base.strokeWidth = 3;
      base.arrowEnd = true;
      break;
    case "path":
      base.fill = "none";
      base.strokeWidth = 3;
      base.nodes = [];
      base.closed = false;
      break;
    case "text":
      base.fill = "none";
      base.stroke = "none";
      base.strokeWidth = 0;
      base.text = "Text";
      base.fontSize = 36;
      base.fontFamily = "Manrope";
      base.bold = false;
      base.italic = false;
      base.align = "left";
      base.textColor = "#111827";
      base.w = 240;
      base.h = 48;
      break;
    case "sticky":
      base.fill = "#ffe08a";
      base.stroke = "rgba(0,0,0,0.12)";
      base.strokeWidth = 1;
      base.radius = 10;
      base.text = "New note";
      base.fontSize = 18;
      base.fontFamily = "Manrope";
      base.textColor = "#1f2937";
      base.w = 190;
      base.h = 130;
      break;
    case "frame":
      base.fill = "none";
      base.stroke = "#94a3b8";
      base.strokeWidth = 2;
      base.radius = 8;
      base.text = "";
      base.fontSize = 15;
      base.fontFamily = "Manrope";
      base.textColor = "#64748b";
      break;
    case "bubble":
    case "thought":
      base.fill = "#ffffff";
      base.stroke = "#111827";
      base.strokeWidth = 2.5;
      base.text = "Speech";
      base.fontSize = 18;
      base.fontFamily = "Manrope";
      base.textColor = "#111827";
      base.w = 190;
      base.h = 130;
      base.tailX = 0.7;
      base.tailY = 0.98;
      break;
    case "caption":
      base.fill = "#fffbe8";
      base.stroke = "#111827";
      base.strokeWidth = 2;
      base.text = "Caption";
      base.fontSize = 16;
      base.fontFamily = "Manrope";
      base.textColor = "#111827";
      base.align = "left";
      base.w = 220;
      base.h = 64;
      break;
    case "star":
      base.points = 5;
      base.innerRatio = 0.45;
      break;
    default:
      break;
  }
  return { ...base, ...patch };
}

export function defaultPhotoAdjust(): PhotoAdjust {
  return {
    exposure: 0,
    brightness: 0,
    contrast: 0,
    saturation: 0,
    hue: 0,
    temperature: 0,
    tint: 0,
    vignette: 0,
    grain: 0,
    blur: 0,
    invert: 0,
  };
}

export function defaultMotion(): MotionState {
  return { duration: 5, fps: 24, loop: true, ease: "easeInOut", tracks: {} };
}
