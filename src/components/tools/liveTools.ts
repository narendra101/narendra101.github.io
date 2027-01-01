import { lazy } from "react";
import type { ComponentType, LazyExoticComponent } from "react";
import type { ToolDef } from "./toolRegistry";

type ToolComponent = ComponentType<{ themeColor?: string }>;

function tool(loader: () => Promise<ToolComponent>): LazyExoticComponent<ToolComponent> {
  return lazy(() => loader().then((component) => ({ default: component })));
}

export const liveTools: Record<string, LazyExoticComponent<ToolComponent>> = {
  "json-formatter": tool(() => import("./JsonFormatter").then((m) => m.JsonFormatter)),
  "json-yaml": tool(() => import("./JsonYaml").then((m) => m.JsonYaml)),
  "json-csv": tool(() => import("./JsonCsv").then((m) => m.JsonCsv)),
  "json-xml": tool(() => import("./JsonXml").then((m) => m.JsonXml)),
  "base64": tool(() => import("./Base64Tool").then((m) => m.Base64Tool)),
  "url-encoder": tool(() => import("./UrlEncoder").then((m) => m.UrlEncoder)),
  "jwt-decoder": tool(() => import("./JwtDecoder").then((m) => m.JwtDecoder)),
  "hash-generator": tool(() => import("./HashGenerator").then((m) => m.HashGenerator)),
  "id-generator": tool(() => import("./IdGenerator").then((m) => m.IdGenerator)),
  "regex-tester": tool(() => import("./RegexTester").then((m) => m.RegexTester)),
  "diff-checker": tool(() => import("./DiffChecker").then((m) => m.DiffChecker)),
  "text-tools": tool(() => import("./TextTools").then((m) => m.TextTools)),
  "markdown-render": tool(() => import("./MarkdownRender").then((m) => m.MarkdownRender)),
  "csv-table": tool(() => import("./CsvTable").then((m) => m.CsvTable)),
  "bcrypt": tool(() => import("./BcryptTool").then((m) => m.BcryptTool)),
  "hmac-generator": tool(() => import("./HmacGenerator").then((m) => m.HmacGenerator)),
  "html-entity": tool(() => import("./HtmlEntity").then((m) => m.HtmlEntity)),
  "password-strength": tool(() => import("./PasswordStrengthTool").then((m) => m.PasswordStrength)),
  "token-detector": tool(() => import("./TokenDetector").then((m) => m.TokenDetector)),
  "password-gen": tool(() => import("./PasswordGenerator").then((m) => m.PasswordGenerator)),
  "qr-generator": tool(() => import("./QrGenerator").then((m) => m.QrGenerator)),
  "lorem-ipsum": tool(() => import("./LoremIpsum").then((m) => m.LoremIpsum)),
  "fake-data": tool(() => import("./FakeData").then((m) => m.FakeData)),
  "color-converter": tool(() => import("./ColorConverter").then((m) => m.ColorConverter)),
  "css-builder": tool(() => import("./CssBuilder").then((m) => m.CssBuilder)),
  "timestamp-converter": tool(() => import("./TimestampConverter").then((m) => m.TimestampConverter)),
  "cron-explainer": tool(() => import("./CronExplainer").then((m) => m.CronExplainer)),
  "image-compressor": tool(() => import("./ImageCompressor").then((m) => m.ImageCompressor)),
  "image-editor": tool(() => import("./ImageEditor").then((m) => m.ImageEditor)),
  "image-base64": tool(() => import("./ImageBase64").then((m) => m.ImageBase64)),
  "palette-extractor": tool(() => import("./PaletteExtractor").then((m) => m.PaletteExtractor)),
  "pdf-merge": tool(() => import("./PdfMerge").then((m) => m.PdfMerge)),
  "pdf-to-image": tool(() => import("./PdfToImage").then((m) => m.PdfToImage)),
  "exif-viewer": tool(() => import("./ExifViewer").then((m) => m.ExifViewer)),
  "code-playground": tool(() => import("./CodePlayground").then((m) => m.CodePlayground)),
  "sql-playground": tool(() => import("./SqlPlayground").then((m) => m.SqlPlayground)),
  "diff-merge-ui": tool(() => import("./DiffMerge").then((m) => m.DiffMerge)),
  "screen-record": tool(() => import("./ScreenRecorder").then((m) => m.ScreenRecorder)),
  "barcode-scanner": tool(() => import("./BarcodeScanner").then((m) => m.BarcodeScanner)),
  "api-client": tool(() => import("./ApiClient").then((m) => m.ApiClient)),
  "ai-tools": tool(() => import("./AiTools").then((m) => m.AiTools)),
  "url-render": tool(() => import("./UrlRender").then((m) => m.UrlRender)),
  "network-lookup": tool(() => import("./NetworkLookup").then((m) => m.NetworkLookup)),
  "uptime-checker": tool(() => import("./UptimeChecker").then((m) => m.UptimeChecker)),
  "drawing-studio": tool(() => import("./drawing/DrawingStudio").then((m) => m.DrawingStudio)),
};

export function isLive(tool: ToolDef): boolean {
  return tool.status === "live" && Boolean(liveTools[tool.id]);
}
