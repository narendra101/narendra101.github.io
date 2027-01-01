export type Confidence = "high" | "medium" | "low";

export interface Detection {
  name: string;
  confidence: Confidence;
  note: string;
}

function luhnValid(digits: string): boolean {
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let value = digits.charCodeAt(i) - 48;
    if (double) {
      value *= 2;
      if (value > 9) value -= 9;
    }
    sum += value;
    double = !double;
  }
  return digits.length > 0 && sum % 10 === 0;
}

function looksLikeJwt(value: string): boolean {
  const parts = value.split(".");
  if (parts.length !== 3 || !/^[A-Za-z0-9_-]+$/.test(parts[0]) || !/^[A-Za-z0-9_-]+$/.test(parts[1])) return false;
  try {
    const unpadded = parts[0].replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
    const json: unknown = JSON.parse(atob(unpadded + "=".repeat((4 - (unpadded.length % 4)) % 4)));
    return json !== null && typeof json === "object" && ("alg" in json || "typ" in json);
  } catch {
    return false;
  }
}

function printableBase64(value: string): boolean {
  if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(value)) return false;
  const unpadded = value.replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
  if (unpadded.length < 8 || unpadded.length % 4 === 1) return false;
  try {
    const binary = atob(unpadded + "=".repeat((4 - (unpadded.length % 4)) % 4));
    let printable = 0;
    for (let i = 0; i < binary.length; i++) {
      const code = binary.charCodeAt(i);
      if (code >= 32 && code <= 126) printable++;
    }
    return binary.length > 0 && printable / binary.length > 0.85;
  } catch {
    return false;
  }
}

export function detectToken(raw: string): Detection[] {
  const value = raw.trim();
  if (!value) return [];
  const found: Detection[] = [];
  const add = (name: string, confidence: Confidence, note: string) => {
    if (!found.some((item) => item.name === name)) found.push({ name, confidence, note });
  };

  if (looksLikeJwt(value)) {
    add("JSON Web Token (JWT)", "high", "Three dot-separated parts with a JSON header. Use the JWT Decoder to read it.");
  } else if (/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/.test(value)) {
    add("Token with three parts", "low", "It looks like a JWT, but the header is not JSON.");
  }

  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
    add("UUID", "high", "A 36-character identifier in 8-4-4-4-12 form.");
  }
  if (/^[0-9A-HJKMNP-TV-Z]{26}$/.test(value)) {
    add("ULID", "high", "A 26-character identifier in Crockford base32.");
  }

  if (/^(AKIA|ASIA)[0-9A-Z]{16}$/.test(value)) add("AWS access key ID", "high", "Treat it as a secret. Remove access for it if it leaked.");
  if (/^(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}$/.test(value)) add("GitHub token", "high", "A GitHub personal access or OAuth token. Treat it as a secret.");
  if (/^github_pat_[A-Za-z0-9_]{20,}$/.test(value)) add("GitHub fine-grained token", "high", "Treat it as a secret.");
  if (/^(sk|pk|rk)_(live|test)_[A-Za-z0-9]{10,}$/.test(value)) add("Stripe API key", "high", "A live key can move money. Keep it private.");
  if (/^xox[baprs]-[A-Za-z0-9-]{10,}$/.test(value)) add("Slack token", "high", "A Slack API token. Treat it as a secret.");
  if (/^AIza[0-9A-Za-z_-]{35}$/.test(value)) add("Google API key", "high", "Restrict or rotate this key if it leaked.");
  if (/^SG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}$/.test(value)) add("SendGrid API key", "high", "Treat it as a secret.");
  if (/^npm_[A-Za-z0-9]{36}$/.test(value)) add("npm access token", "high", "Treat it as a secret.");
  if (/^sk-[A-Za-z0-9_-]{20,}$/.test(value)) add("Secret key with sk- prefix", "high", "Common for AI APIs such as OpenAI. Treat it as a secret.");
  if (/^SK[0-9a-f]{32}$/.test(value)) add("Twilio API key", "medium", "Two letters, then 32 hex characters. Check it before you trust the match.");
  if (/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(value)) add("bcrypt password hash", "high", "A password hash, not a password. Use the Bcrypt tool to check a password.");
  if (/^-----BEGIN [A-Z ]+-----/.test(value)) add("PEM key or certificate", "high", "This holds key material. Keep private keys offline and safe.");
  if (/^(ssh-rsa|ssh-ed25519|ecdsa-sha2-\S+)\s+AAAA[0-9A-Za-z+/=]+/.test(value)) add("SSH public key", "high", "A public key. It is safe to share; the private key is not.");
  if (/^Bearer\s+\S+$/i.test(value)) add("Bearer auth header", "medium", "A header with a token after the word Bearer.");
  if (/^Basic\s+[A-Za-z0-9+/=]{8,}$/i.test(value)) add("Basic auth header", "medium", "The text after Basic is Base64 of user:password.");

  if (/^[0-9a-f]+$/i.test(value)) {
    const lengths: Record<number, string> = { 32: "MD5", 40: "SHA-1", 64: "SHA-256", 96: "SHA-384", 128: "SHA-512" };
    if (lengths[value.length]) add("Hex digest", "medium", `It matches the length of a ${lengths[value.length]} hash.`);
    else if (value.length >= 16) add("Hex string", "low", "A string of hex digits. It may be a hash or an ID.");
  }
  if (printableBase64(value)) add("Base64 text", "medium", "The value decodes to plain text.");

  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) add("Email address", "high", "An email address.");
  if (/^https?:\/\/\S+$/i.test(value)) add("URL", "high", "A web address.");
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(value) && value.split(".").every((part) => Number(part) <= 255)) {
    add("IPv4 address", "high", "Four numbers from 0 to 255.");
  }
  if (/^[0-9a-f:]+$/i.test(value) && value.includes(":") && value.split(":").length >= 3 && value.length <= 45) {
    add("IPv6 address", "low", "Hex values separated by colons.");
  }
  const digitsOnly = value.replace(/[\s-]/g, "");
  if (/^\d{13,19}$/.test(digitsOnly) && luhnValid(digitsOnly)) {
    add("Payment card number", "high", "It passes the Luhn check. Do not store or share real card data.");
  }
  const digitCount = (value.match(/\d/g) ?? []).length;
  if (/^\+?[0-9 ()-]{7,20}$/.test(value) && digitCount >= 10 && digitCount <= 15 && !/^\d{13,19}$/.test(digitsOnly)) {
    add("Phone number", "medium", "A pattern used for phone numbers.");
  }
  if (/^#?([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(value)) add("Hex color", "medium", "A color in hex form.");

  const order: Record<Confidence, number> = { high: 0, medium: 1, low: 2 };
  return found.sort((a, b) => order[a.confidence] - order[b.confidence]);
}
