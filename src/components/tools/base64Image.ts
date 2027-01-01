export interface DecodedImage {
  dataUrl: string | null;
  mime: string;
  bytes: number;
  error: string | null;
}

export const MIME_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/svg+xml": "svg",
  "image/bmp": "bmp",
  "image/x-icon": "ico",
};

export function detectImageMime(bytes: Uint8Array): string | null {
  const starts = (...sig: number[]) => sig.every((value, index) => bytes[index] === value);
  if (starts(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x47, 0x49, 0x46, 0x38)) return "image/gif";
  if (
    starts(0x52, 0x49, 0x46, 0x46) &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  if (starts(0x42, 0x4d)) return "image/bmp";
  if (starts(0x00, 0x00, 0x01, 0x00)) return "image/x-icon";
  const head = new TextDecoder().decode(bytes.slice(0, 1024)).trimStart();
  if (/^(<\?xml[\s\S]*)?<svg[\s>]/i.test(head)) return "image/svg+xml";
  return null;
}

export function cleanBase64(text: string): string {
  const compact = text.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  const pad = compact.length % 4;
  return pad === 0 ? compact : compact + "=".repeat(4 - pad);
}

export function decodeBase64Bytes(base64: string): Uint8Array | null {
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

export function parseBase64Image(raw: string): DecodedImage {
  const empty: DecodedImage = { dataUrl: null, mime: "", bytes: 0, error: null };
  const text = raw.trim();
  if (!text) return empty;
  let declared = "";
  let payload = text;
  const dataUrl = text.match(/^data:([^,]*?);base64,([\s\S]+)$/i);
  if (dataUrl) {
    declared = (dataUrl[1].split(";")[0] ?? "").trim().toLowerCase();
    payload = dataUrl[2];
    if (declared && !declared.startsWith("image/")) {
      return { ...empty, error: "The data URL is not an image type. Use data:image/png;base64,... or a raw Base64 image." };
    }
  } else if (text.startsWith("data:")) {
    return { ...empty, error: "The data URL must start with data:image/...;base64, followed by the Base64 text." };
  } else if (!/^[A-Za-z0-9+/=_\-\s]+$/.test(text)) {
    return { ...empty, error: "This is not Base64 data. Paste a data URL or Base64 text only." };
  }
  const base64 = cleanBase64(payload);
  if (!base64 || base64.length % 4 === 1) return { ...empty, error: "The Base64 data is not valid." };
  const bytes = decodeBase64Bytes(base64);
  if (!bytes || bytes.length === 0) return { ...empty, error: "The Base64 data is not valid." };
  const detected = detectImageMime(bytes);
  const mime = detected ?? (declared.startsWith("image/") ? declared : "");
  if (!mime) {
    return { ...empty, error: "This Base64 data is not an image. Supported types: PNG, JPEG, GIF, WebP, SVG, BMP and ICO." };
  }
  return { dataUrl: `data:${mime};base64,${base64}`, mime, bytes: bytes.length, error: null };
}

export function base64FromDataUrl(dataUrl: string): string {
  const index = dataUrl.indexOf(",");
  return index >= 0 ? dataUrl.slice(index + 1) : dataUrl;
}

export function dataUrlBytes(dataUrl: string): number {
  return decodeBase64Bytes(base64FromDataUrl(dataUrl))?.length ?? 0;
}
