const MAX_SCENE_BYTES = 8 * 1024 * 1024;
const MAX_LINK_CHARS = 120_000;

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): Uint8Array {
  const binary = atob(value.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

export async function createSceneLink(json: string): Promise<string> {
  const input = new TextEncoder().encode(json);
  if (input.byteLength > MAX_SCENE_BYTES) throw new Error("This scene is too large for a link. Export a scene file instead.");
  let bytes = input;
  let format = "plain";
  if (typeof CompressionStream !== "undefined") {
    const stream = new Blob([input]).stream().pipeThrough(new CompressionStream("gzip"));
    bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    format = "gzip";
  }
  const payload = format + "." + toBase64Url(bytes);
  if (payload.length > MAX_LINK_CHARS) throw new Error("This scene is too large for a link. Export a scene file instead.");
  const url = new URL(window.location.href);
  url.hash = "drawing=" + payload;
  return url.toString();
}

export async function readSceneLink(hash: string): Promise<string> {
  const payload = hash.slice("#drawing=".length);
  if (payload.length > MAX_LINK_CHARS) throw new Error("Shared scene is too large.");
  const separator = payload.indexOf(".");
  const format = payload.slice(0, separator);
  const bytes = fromBase64Url(payload.slice(separator + 1));
  if (format === "plain") return new TextDecoder().decode(bytes);
  if (format !== "gzip" || typeof DecompressionStream === "undefined") throw new Error("This browser cannot open the shared scene.");
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_SCENE_BYTES) throw new Error("Shared scene is too large.");
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  const result = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder().decode(result);
}
