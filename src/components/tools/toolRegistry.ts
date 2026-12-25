export type ToolStatus = "live" | "wip" | "planned";
export type ToolTier = 1 | 2 | 3;

export type ToolCategory =
  | "text-data"
  | "encoders-security"
  | "generators"
  | "image-media"
  | "dev-utilities"
  | "needs-backend";

export interface ToolDef {
  id: string;
  name: string;
  description: string;
  category: ToolCategory;
  status: ToolStatus;
  tier: ToolTier;
  /** Set once the tool ships; locked tools have no href. */
  href?: string;
  /** Short feasibility note surfaced on the card. */
  notes?: string;
}

export interface ToolCategoryMeta {
  id: ToolCategory;
  label: string;
  blurb: string;
}

export const toolCategories: ToolCategoryMeta[] = [
  { id: "text-data", label: "Text & Data", blurb: "Format, convert and inspect structured data." },
  { id: "encoders-security", label: "Encoders & Security", blurb: "Encode, hash and sanity-check secrets." },
  { id: "generators", label: "Generators", blurb: "Spin up QR codes, colors and placeholder data." },
  { id: "image-media", label: "Image & Media", blurb: "Compress, convert and dissect visuals." },
  { id: "dev-utilities", label: "Dev Utilities", blurb: "Playgrounds and recorders with a few limits." },
  { id: "needs-backend", label: "Network & AI", blurb: "Use online services and AI from your browser. Some sites limit access." },
];

function t(id: string, name: string, description: string, category: ToolCategory, tier: ToolTier): ToolDef {
  return { id, name, description, category, tier, status: "planned" };
}

export const tools: ToolDef[] = [
  { ...t("json-formatter", "JSON Formatter", "Validate, beautify and minify JSON.", "text-data", 1), status: "live", href: "/tools/json-formatter" },
  { ...t("json-yaml", "JSON ↔ YAML", "Convert between JSON and YAML.", "text-data", 1), status: "live", href: "/tools/json-yaml" },
  { ...t("json-csv", "JSON ↔ CSV", "Convert between JSON and CSV.", "text-data", 1), status: "live", href: "/tools/json-csv" },
  { ...t("json-xml", "JSON ↔ XML", "Convert between JSON and XML.", "text-data", 1), status: "live", href: "/tools/json-xml" },
  { ...t("base64", "Base64 Encode / Decode", "Encode or decode text and files.", "text-data", 1), status: "live", href: "/tools/base64" },
  { ...t("url-encoder", "URL Encode / Decode", "Encode URLs and parse query strings.", "text-data", 1), status: "live", href: "/tools/url-encoder" },
  { ...t("jwt-decoder", "JWT Decoder", "Inspect a JWT header and payload.", "text-data", 1), status: "live", href: "/tools/jwt-decoder" },
  { ...t("hash-generator", "Hash Generator", "MD5, SHA-1, SHA-256 and SHA-512.", "text-data", 1), status: "live", href: "/tools/hash-generator" },
  { ...t("id-generator", "ID Generator", "UUID, ULID and nanoid values.", "text-data", 1), status: "live", href: "/tools/id-generator" },
  { ...t("regex-tester", "Regex Tester", "Test patterns with live highlighting.", "text-data", 1), status: "live", href: "/tools/regex-tester" },
  { ...t("diff-checker", "Diff Checker", "Compare two texts side by side.", "text-data", 1), status: "live", href: "/tools/diff-checker" },
  { ...t("text-tools", "Text Tools", "Case, count, sort and dedupe text.", "text-data", 1), status: "live", href: "/tools/text-tools" },
  { ...t("markdown-render", "Markdown Renderer", "Preview Markdown as HTML.", "text-data", 1), status: "live", href: "/tools/markdown-render" },
  { ...t("csv-table", "CSV Table Editor", "View and edit CSV as a table.", "text-data", 1), status: "live", href: "/tools/csv-table" },
  { ...t("bcrypt", "Bcrypt Hash / Verify", "Hash and verify passwords in-browser.", "encoders-security", 1), status: "live", href: "/tools/bcrypt" },
  { ...t("hmac-generator", "HMAC Generator", "Sign messages with a shared key.", "encoders-security", 1), status: "live", href: "/tools/hmac-generator" },
  { ...t("html-entity", "HTML Entity / Unicode", "Escape and decode HTML entities.", "encoders-security", 1), status: "live", href: "/tools/html-entity" },
  { ...t("password-strength", "Password Strength", "Score a password's resilience.", "encoders-security", 1), status: "live", href: "/tools/password-strength" },
  { ...t("token-detector", "Token Detector", "Identify the format of a secret.", "encoders-security", 1), status: "live", href: "/tools/token-detector" },
  { ...t("password-gen", "Password Generator", "Generate strong random passwords.", "encoders-security", 1), status: "live", href: "/tools/password-gen" },
  { ...t("qr-generator", "QR Code Generator", "Create downloadable PNG/SVG QR codes.", "generators", 1), status: "live", href: "/tools/qr-generator" },
  { ...t("lorem-ipsum", "Lorem Ipsum", "Generate placeholder text.", "generators", 1), status: "live", href: "/tools/lorem-ipsum" },
  { ...t("fake-data", "Fake Data Generator", "Names, emails and addresses.", "generators", 1), status: "live", href: "/tools/fake-data" },
  { ...t("color-converter", "Color Converter", "HEX, RGB, HSL and pickers.", "generators", 1), status: "live", href: "/tools/color-converter" },
  { ...t("css-builder", "CSS Gradient / Shadow", "Build gradients and shadows.", "generators", 1), status: "live", href: "/tools/css-builder" },
  { ...t("timestamp-converter", "Timestamp Converter", "Unix time ↔ human dates.", "generators", 1), status: "live", href: "/tools/timestamp-converter" },
  { ...t("cron-explainer", "Cron Explainer", "Describe a cron expression.", "generators", 1), status: "live", href: "/tools/cron-explainer" },
  { ...t("drawing-studio", "Drawing Studio", "Paint, photo edit, vector, whiteboard, pixel art, comics and motion in one full-screen editor.", "image-media", 1), status: "live", href: "/tools/drawing-studio" },
  { ...t("image-compressor", "Image Compressor", "Compress, resize and convert images.", "image-media", 1), status: "live", href: "/tools/image-compressor" },
  { ...t("image-editor", "Image Crop / Rotate", "Crop, rotate and flip images.", "image-media", 1), status: "live", href: "/tools/image-editor" },
  { ...t("image-base64", "Image ⇄ Base64", "Convert images to and from Base64.", "image-media", 1), status: "live", href: "/tools/image-base64" },
  { ...t("palette-extractor", "Palette Extractor", "Pull a palette from any image.", "image-media", 1), status: "live", href: "/tools/palette-extractor" },
  { ...t("pdf-merge", "PDF Merge / Split", "Combine or split PDF pages.", "image-media", 1), status: "live", href: "/tools/pdf-merge" },
  { ...t("pdf-to-image", "PDF → Image", "Render PDF pages as images.", "image-media", 1), status: "live", href: "/tools/pdf-to-image" },
  { ...t("exif-viewer", "EXIF Viewer", "Read image metadata and EXIF.", "image-media", 1), status: "live", href: "/tools/exif-viewer" },
  { ...t("code-playground", "Code Playground", "Run HTML/CSS/JS in a sandbox.", "dev-utilities", 2), status: "live", href: "/tools/code-playground" },
  { ...t("sql-playground", "SQL Playground", "Query an in-memory SQLite DB.", "dev-utilities", 2), status: "live", href: "/tools/sql-playground" },
  { ...t("diff-merge-ui", "Diff / Merge UI", "Visual side-by-side merge view.", "dev-utilities", 2), status: "live", href: "/tools/diff-merge-ui" },
  { ...t("screen-record", "Screen Recorder", "Record your screen to a file.", "dev-utilities", 2), status: "live", href: "/tools/screen-record" },
  { ...t("barcode-scanner", "Barcode / QR Scanner", "Scan codes with your camera.", "dev-utilities", 2), status: "live", href: "/tools/barcode-scanner" },
  { ...t("api-client", "API Client", "Send HTTP requests from your browser.", "needs-backend", 3), status: "live", href: "/tools/api-client" },
  { ...t("ai-tools", "AI Chat / Summarize", "Chat and summarize text with Gemini.", "needs-backend", 3), status: "live", href: "/tools/ai-tools" },
  { ...t("url-render", "URL / Screenshot", "Preview a URL as a screenshot or frame.", "needs-backend", 3), status: "live", href: "/tools/url-render" },
  { ...t("network-lookup", "DNS / IP / WHOIS", "Look up DNS, IP info and WHOIS records.", "needs-backend", 3), status: "live", href: "/tools/network-lookup" },
  { ...t("uptime-checker", "Uptime Checker", "Check sites on a schedule in your browser.", "needs-backend", 3), status: "live", href: "/tools/uptime-checker" },
];
