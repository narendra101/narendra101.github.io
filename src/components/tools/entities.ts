const NAMED: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0",
  copy: "©", reg: "®", trade: "™", hellip: "…", mdash: "—", ndash: "–",
  lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", euro: "€", pound: "£", yen: "¥", cent: "¢",
  times: "×", divide: "÷", plusmn: "±", deg: "°", middot: "·", bull: "•", sect: "§", para: "¶",
  larr: "←", rarr: "→", uarr: "↑", darr: "↓", harr: "↔", hearts: "♥", check: "✓",
  laquo: "«", raquo: "»", micro: "µ", frac12: "½", frac14: "¼", frac34: "¾", sup2: "²", sup3: "³",
  infin: "∞", ne: "≠", le: "≤", ge: "≥",
  aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", ntilde: "ñ", ccedil: "ç",
  Auml: "Ä", Ouml: "Ö", Uuml: "Ü", auml: "ä", ouml: "ö", uuml: "ü", szlig: "ß",
};

const LOWER_NAMES: Record<string, string> = Object.fromEntries(
  Object.entries(NAMED).map(([name, value]) => [name.toLowerCase(), value]),
);

export function escapeHtml(text: string, nonAscii = false): string {
  let out = "";
  for (const ch of text) {
    if (ch === "&") out += "&amp;";
    else if (ch === "<") out += "&lt;";
    else if (ch === ">") out += "&gt;";
    else if (ch === '"') out += "&quot;";
    else if (ch === "'") out += "&#39;";
    else if (nonAscii && (ch.codePointAt(0) ?? 0) > 0x7f) out += `&#${ch.codePointAt(0)};`;
    else out += ch;
  }
  return out;
}

function codePointText(code: number): string | null {
  if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return null;
  if (code >= 0xd800 && code <= 0xdfff) return null;
  try {
    return String.fromCodePoint(code);
  } catch {
    return null;
  }
}

export function decodeHtml(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z][a-zA-Z0-9]*);/g, (whole, body: string) => {
    if (body.startsWith("#x") || body.startsWith("#X")) {
      return codePointText(parseInt(body.slice(2), 16)) ?? whole;
    }
    if (body.startsWith("#")) return codePointText(parseInt(body.slice(1), 10)) ?? whole;
    if (body in NAMED) return NAMED[body];
    const lower = body.toLowerCase();
    if (lower in LOWER_NAMES) return LOWER_NAMES[lower];
    return whole;
  });
}
