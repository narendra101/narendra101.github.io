import { bytesToBase64 } from "./encoding";

export interface HmacResult {
  hex: string;
  base64: string;
  error: string | null;
}

export async function computeHmac(algorithm: string, key: string, message: string): Promise<HmacResult> {
  if (!key) return { hex: "", base64: "", error: null };
  try {
    const encoder = new TextEncoder();
    const cryptoKey = await crypto.subtle.importKey("raw", encoder.encode(key), { name: "HMAC", hash: algorithm }, false, ["sign"]);
    const signature = await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(message));
    const bytes = new Uint8Array(signature);
    let hex = "";
    for (const byte of bytes) hex += byte.toString(16).padStart(2, "0");
    return { hex, base64: bytesToBase64(bytes), error: null };
  } catch {
    return { hex: "", base64: "", error: "HMAC needs a secure page. Open this site with https or on localhost." };
  }
}
