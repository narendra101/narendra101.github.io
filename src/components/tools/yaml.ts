export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export type ConvertResult = { output: string; error: null } | { output: ""; error: string };

class YamlError extends Error {
  constructor(message: string, line?: number) {
    super(line ? `Line ${line}: ${message}` : message);
  }
}

interface Line {
  indent: number;
  text: string;
  number: number;
}

function stripComment(raw: string): string {
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (quote) {
      if (quote === '"' && ch === "\\") { i++; continue; }
      if (ch === quote) {
        if (quote === "'" && raw[i + 1] === "'") { i++; continue; }
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; continue; }
    if (ch === "#" && (i === 0 || /\s/.test(raw[i - 1]))) return raw.slice(0, i);
  }
  return raw;
}

function tokenize(input: string): Line[] {
  const lines: Line[] = [];
  input.split(/\r?\n/).forEach((raw, idx) => {
    const cleaned = stripComment(raw).replace(/\s+$/, "");
    if (!cleaned.trim()) return;
    if (/^[ ]*\t/.test(cleaned)) throw new YamlError("Use spaces, not tabs, to indent YAML.", idx + 1);
    const indent = (cleaned.match(/^[ ]*/) as RegExpMatchArray)[0].length;
    const text = cleaned.slice(indent);
    if (indent === 0 && (text === "---" || text === "...")) return;
    lines.push({ indent, text, number: idx + 1 });
  });
  return lines;
}

function findKeyColon(text: string): number {
  let quote: '"' | "'" | null = null;
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (quote === '"' && ch === "\\") { i++; continue; }
      if (ch === quote) {
        if (quote === "'" && text[i + 1] === "'") { i++; continue; }
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; continue; }
    if (ch === "{" || ch === "[") depth++;
    else if (ch === "}" || ch === "]") depth--;
    else if (ch === ":" && depth === 0 && (i === text.length - 1 || /\s/.test(text[i + 1]))) return i;
  }
  return -1;
}

function parsePlain(text: string): JsonValue {
  const value = text.trim();
  if (value === "" || /^(null|Null|NULL|~)$/.test(value)) return null;
  if (/^(true|True|TRUE)$/.test(value)) return true;
  if (/^(false|False|FALSE)$/.test(value)) return false;
  if (/^[-+]?[0-9][0-9_]*$/.test(value)) return Number(value.replace(/_/g, ""));
  if (/^[-+]?(\.[0-9]+|[0-9][0-9_]*(\.[0-9]*)?)([eE][-+]?[0-9]+)?$/.test(value)) return Number(value.replace(/_/g, ""));
  if (/^0x[0-9a-fA-F_]+$/.test(value)) return parseInt(value.slice(2).replace(/_/g, ""), 16);
  if (/^0o[0-7_]+$/.test(value)) return parseInt(value.slice(2).replace(/_/g, ""), 8);
  if (/^[-+]?(\.inf|\.Inf|\.INF)$/.test(value)) return value.startsWith("-") ? -Infinity : Infinity;
  if (/^(\.nan|\.NaN|\.NAN)$/.test(value)) return NaN;
  return value;
}

function readEscape(text: string, at: number): { char: string; next: number } {
  const esc = text[at];
  switch (esc) {
    case "n": return { char: "\n", next: at + 1 };
    case "t": return { char: "\t", next: at + 1 };
    case "r": return { char: "\r", next: at + 1 };
    case "b": return { char: "\b", next: at + 1 };
    case "f": return { char: "\f", next: at + 1 };
    case "0": return { char: "\0", next: at + 1 };
    case "u": {
      const hex = text.slice(at + 1, at + 5);
      if (!/^[0-9a-fA-F]{4}$/.test(hex)) return { char: "u", next: at + 1 };
      return { char: String.fromCharCode(parseInt(hex, 16)), next: at + 5 };
    }
    default: return { char: esc ?? "", next: at + 1 };
  }
}

function parseQuoted(text: string, line: number): string {
  const quote = text[0];
  let out = "";
  let i = 1;
  for (; i < text.length; i++) {
    const ch = text[i];
    if (quote === "'") {
      if (ch === "'") {
        if (text[i + 1] === "'") { out += "'"; i++; continue; }
        break;
      }
      out += ch;
      continue;
    }
    if (ch === "\\") { const esc = readEscape(text, i + 1); out += esc.char; i = esc.next - 1; continue; }
    if (ch === '"') break;
    out += ch;
  }
  if (i >= text.length) throw new YamlError("This quoted text has no closing quote.", line);
  if (text.slice(i + 1).trim() !== "") throw new YamlError("Unexpected text after the closing quote.", line);
  return out;
}

function parseKey(raw: string, line: number): string {
  const key = raw.trim();
  if (!key) throw new YamlError("A key cannot be empty.", line);
  if (key.startsWith('"') || key.startsWith("'")) return parseQuoted(key, line);
  return key;
}

class FlowParser {
  private i = 0;
  constructor(private text: string, private line: number) {}

  parse(): JsonValue {
    const value = this.value();
    this.ws();
    if (this.i < this.text.length) throw this.err("Unexpected text after the value.");
    return value;
  }

  private err(message: string) {
    return new YamlError(message, this.line);
  }

  private ws() {
    while (this.i < this.text.length && /\s/.test(this.text[this.i])) this.i++;
  }

  private value(): JsonValue {
    this.ws();
    const ch = this.text[this.i];
    if (ch === undefined) throw this.err("A value is missing.");
    if (ch === "{") return this.object();
    if (ch === "[") return this.array();
    if (ch === '"' || ch === "'") return this.quoted();
    return this.plain();
  }

  private quoted(): string {
    const quote = this.text[this.i];
    this.i++;
    let out = "";
    while (this.i < this.text.length) {
      const ch = this.text[this.i];
      if (quote === "'") {
        if (ch === "'") {
          if (this.text[this.i + 1] === "'") { out += "'"; this.i += 2; continue; }
          this.i++;
          return out;
        }
        out += ch;
        this.i++;
        continue;
      }
      if (ch === "\\") {
        const esc = readEscape(this.text, this.i + 1);
        out += esc.char;
        this.i = esc.next;
        continue;
      }
      if (ch === '"') { this.i++; return out; }
      out += ch;
      this.i++;
    }
    throw this.err("This quoted text has no closing quote.");
  }

  private plain(): JsonValue {
    const start = this.i;
    while (this.i < this.text.length && !/[,}\]]/.test(this.text[this.i])) this.i++;
    const raw = this.text.slice(start, this.i).trim();
    if (!raw) throw this.err("A value is missing.");
    return parsePlain(raw);
  }

  private key(): string {
    this.ws();
    const ch = this.text[this.i];
    if (ch === '"' || ch === "'") return this.quoted();
    const start = this.i;
    while (this.i < this.text.length && !/[:,}\]]/.test(this.text[this.i])) this.i++;
    const key = this.text.slice(start, this.i).trim();
    if (!key) throw this.err("A key is missing in the flow mapping.");
    return key;
  }

  private object(): JsonValue {
    this.i++;
    const obj: Record<string, JsonValue> = Object.create(null);
    this.ws();
    if (this.text[this.i] === "}") { this.i++; return obj; }
    for (;;) {
      const key = this.key();
      this.ws();
      if (this.text[this.i] !== ":") throw this.err("Expected ':' after a key in the flow mapping.");
      this.i++;
      obj[key] = this.value();
      this.ws();
      const ch = this.text[this.i];
      if (ch === ",") {
        this.i++;
        this.ws();
        if (this.text[this.i] === "}") { this.i++; return obj; }
        continue;
      }
      if (ch === "}") { this.i++; return obj; }
      throw this.err("Expected ',' or '}' in the flow mapping.");
    }
  }

  private array(): JsonValue {
    this.i++;
    const arr: JsonValue[] = [];
    this.ws();
    if (this.text[this.i] === "]") { this.i++; return arr; }
    for (;;) {
      arr.push(this.value());
      this.ws();
      const ch = this.text[this.i];
      if (ch === ",") {
        this.i++;
        this.ws();
        if (this.text[this.i] === "]") { this.i++; return arr; }
        continue;
      }
      if (ch === "]") { this.i++; return arr; }
      throw this.err("Expected ',' or ']' in the flow sequence.");
    }
  }
}

function parseInline(text: string, line: number): JsonValue {
  const value = text.trim();
  if (value.startsWith("{") || value.startsWith("[")) return new FlowParser(value, line).parse();
  if (value.startsWith('"') || value.startsWith("'")) return parseQuoted(value, line);
  if (/^[&*!]/.test(value)) throw new YamlError("Anchors, aliases and tags are not supported.", line);
  if (/^[|>]/.test(value)) throw new YamlError("A block scalar is not allowed in this position.", line);
  return parsePlain(value);
}

function parseYaml(input: string): JsonValue {
  const lines = tokenize(input);
  if (lines.length === 0) return null;
  let index = 0;

  function readBlockScalar(header: string, parentIndent: number): string {
    const style = header[0];
    const chomp = header[1];
    const collected: string[] = [];
    let blockIndent: number | null = null;
    while (index < lines.length && lines[index].indent > parentIndent) {
      const line = lines[index];
      if (blockIndent === null) blockIndent = line.indent;
      collected.push(" ".repeat(Math.max(0, line.indent - blockIndent)) + line.text);
      index++;
    }
    const body = style === "|" ? collected.join("\n") : collected.join(" ");
    return body + (chomp === "-" ? "" : "\n");
  }

  function parseBlock(indent: number): JsonValue {
    const line = lines[index];
    if (line.text === "-" || line.text.startsWith("- ")) return parseSequence(indent);
    return parseMapping(indent);
  }

  function parseSequence(indent: number): JsonValue {
    const arr: JsonValue[] = [];
    while (index < lines.length && lines[index].indent === indent && (lines[index].text === "-" || lines[index].text.startsWith("- "))) {
      const line = lines[index];
      const rest = line.text === "-" ? "" : line.text.slice(2);
      const trimmed = rest.trim();
      index++;
      if (!trimmed) {
        if (index < lines.length && lines[index].indent > indent) arr.push(parseBlock(lines[index].indent));
        else arr.push(null);
        continue;
      }
      if (/^[|>][-+]?$/.test(trimmed)) { arr.push(readBlockScalar(trimmed, indent)); continue; }
      if (findKeyColon(trimmed) >= 0) {
        const restIndent = indent + (line.text.length - rest.length) + (rest.length - rest.trimStart().length);
        lines.splice(index, 0, { indent: restIndent, text: trimmed, number: line.number });
        arr.push(parseMapping(restIndent));
        continue;
      }
      arr.push(parseInline(trimmed, line.number));
    }
    return arr;
  }

  function parseMapping(indent: number): JsonValue {
    const obj: Record<string, JsonValue> = Object.create(null);
    while (index < lines.length && lines[index].indent === indent && !(lines[index].text === "-" || lines[index].text.startsWith("- "))) {
      const line = lines[index];
      const colon = findKeyColon(line.text);
      if (colon < 0) throw new YamlError("Expected 'key: value' on this line.", line.number);
      const key = parseKey(line.text.slice(0, colon), line.number);
      const rest = line.text.slice(colon + 1).trim();
      index++;
      if (!rest) {
        if (index < lines.length && lines[index].indent > indent) obj[key] = parseBlock(lines[index].indent);
        else if (index < lines.length && lines[index].indent === indent && (lines[index].text === "-" || lines[index].text.startsWith("- "))) obj[key] = parseSequence(indent);
        else obj[key] = null;
        continue;
      }
      if (/^[|>][-+]?$/.test(rest)) { obj[key] = readBlockScalar(rest, indent); continue; }
      if (/^[|>]/.test(rest)) throw new YamlError("This block scalar header is not supported. Use | or >.", line.number);
      obj[key] = parseInline(rest, line.number);
    }
    return obj;
  }

  const value = parseBlock(lines[0].indent);
  if (index < lines.length) throw new YamlError("Check the indentation of this line.", lines[index].number);
  return value;
}

function scalarText(text: string): string {
  if (/[\n\r\t]/.test(text)) return JSON.stringify(text);
  const unsafe =
    text === "" ||
    /^\s|\s$/.test(text) ||
    /^[&*!|>'"%@`{},[\]#?:-]/.test(text) ||
    /^(true|false|null|yes|no|on|off|~)$/i.test(text) ||
    /^[-+]?(\d|\.\d)/.test(text) ||
    /:(\s|$)|\s#/.test(text);
  return unsafe ? JSON.stringify(text) : text;
}

function keyText(key: string): string {
  if (key === "" || /[:#\n\r\t]/.test(key) || scalarText(key) !== key) return JSON.stringify(key);
  return key;
}

function scalarLine(value: string | number | boolean | null): string {
  if (value === null) return "null";
  if (typeof value === "boolean") return String(value);
  if (typeof value === "number") {
    if (Number.isNaN(value)) return ".nan";
    if (!Number.isFinite(value)) return value > 0 ? ".inf" : "-.inf";
    return String(value);
  }
  return scalarText(value);
}

function isScalar(value: JsonValue): value is string | number | boolean | null {
  return value === null || typeof value !== "object";
}

function dumpLines(value: JsonValue, indent: number): string[] {
  const pad = " ".repeat(indent);
  if (isScalar(value)) return [`${pad}${scalarLine(value)}`];

  if (Array.isArray(value)) {
    if (value.length === 0) return [`${pad}[]`];
    const out: string[] = [];
    for (const item of value) {
      if (isScalar(item)) { out.push(`${pad}- ${scalarLine(item)}`); continue; }
      if (Array.isArray(item) && item.length === 0) { out.push(`${pad}- []`); continue; }
      if (!Array.isArray(item) && Object.keys(item).length === 0) { out.push(`${pad}- {}`); continue; }
      const sub = dumpLines(item, indent + 2);
      out.push(`${pad}- ${sub[0].slice(indent + 2)}`);
      out.push(...sub.slice(1));
    }
    return out;
  }

  const entries = Object.entries(value);
  if (entries.length === 0) return [`${pad}{}`];
  const out: string[] = [];
  for (const [key, entry] of entries) {
    const name = keyText(key);
    if (isScalar(entry)) { out.push(`${pad}${name}: ${scalarLine(entry)}`); continue; }
    if (Array.isArray(entry) && entry.length === 0) { out.push(`${pad}${name}: []`); continue; }
    if (!Array.isArray(entry) && Object.keys(entry).length === 0) { out.push(`${pad}${name}: {}`); continue; }
    out.push(`${pad}${name}:`);
    out.push(...dumpLines(entry, indent + 2));
  }
  return out;
}

export function jsonToYaml(input: string): ConvertResult {
  if (!input.trim()) return { output: "", error: null };
  try {
    const parsed = JSON.parse(input) as JsonValue;
    return { output: dumpLines(parsed, 0).join("\n") + "\n", error: null };
  } catch (err) {
    return { output: "", error: err instanceof Error ? err.message : "This is not valid JSON." };
  }
}

export function yamlToJson(input: string): ConvertResult {
  if (!input.trim()) return { output: "", error: null };
  try {
    const parsed = parseYaml(input);
    return { output: JSON.stringify(parsed, null, 2), error: null };
  } catch (err) {
    return { output: "", error: err instanceof Error ? err.message : "This is not valid YAML." };
  }
}
