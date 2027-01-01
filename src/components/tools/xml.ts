import type { JsonValue } from "./yaml";

export type XmlResult = { output: string; error: null } | { output: ""; error: string };

function escapeText(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeAttr(text: string): string {
  return escapeText(text).replace(/"/g, "&quot;");
}

function tagName(raw: string): string {
  const name = raw.replace(/[^A-Za-z0-9_.-]/g, "_");
  if (!/^[A-Za-z_]/.test(name)) return `_${name}`;
  return name;
}

function isScalar(value: JsonValue): value is string | number | boolean | null {
  return value === null || typeof value !== "object";
}

function toXml(name: string, value: JsonValue, indent: number): string {
  const pad = " ".repeat(indent * 2);
  const tag = tagName(name);
  if (Array.isArray(value)) {
    if (value.length === 0) return `${pad}<${tag}/>`;
    return value.map((item) => toXml(name, item, indent)).join("\n");
  }
  if (value === null) return `${pad}<${tag}/>`;
  if (typeof value !== "object") return `${pad}<${tag}>${escapeText(String(value))}</${tag}>`;
  const entries = Object.entries(value);
  if (entries.length === 0) return `${pad}<${tag}/>`;
  const attrs: string[] = [];
  const children: string[] = [];
  let text: string | null = null;
  for (const [key, entry] of entries) {
    if (key.startsWith("@") && isScalar(entry)) attrs.push(` ${tagName(key.slice(1))}="${escapeAttr(String(entry ?? ""))}"`);
    else if (key === "#text" && isScalar(entry)) text = String(entry ?? "");
    else children.push(toXml(key, entry, indent + 1));
  }
  const open = `<${tag}${attrs.join("")}>`;
  if (children.length === 0) return `${pad}${open}${text === null ? "" : escapeText(text)}</${tag}>`;
  const lines = children.slice();
  if (text !== null) lines.unshift(`${" ".repeat((indent + 1) * 2)}${escapeText(text)}`);
  return `${pad}${open}\n${lines.join("\n")}\n${pad}</${tag}>`;
}

export function jsonToXml(input: string): XmlResult {
  if (!input.trim()) return { output: "", error: null };
  let parsed: JsonValue;
  try {
    parsed = JSON.parse(input) as JsonValue;
  } catch (err) {
    return { output: "", error: err instanceof Error ? err.message : "This is not valid JSON." };
  }
  if (Array.isArray(parsed)) {
    if (parsed.length === 0) return { output: "<root/>\n", error: null };
    const inner = parsed.map((item) => toXml("item", item, 1)).join("\n");
    return { output: `<root>\n${inner}\n</root>\n`, error: null };
  }
  if (parsed === null || typeof parsed !== "object") return { output: toXml("root", parsed, 0) + "\n", error: null };
  const keys = Object.keys(parsed);
  if (keys.length === 1 && !keys[0].startsWith("@") && keys[0] !== "#text") {
    return { output: toXml(keys[0], parsed[keys[0]], 0) + "\n", error: null };
  }
  return { output: toXml("root", parsed, 0) + "\n", error: null };
}

interface XmlNode {
  name: string;
  attrs: Record<string, string>;
  children: XmlNode[];
  text: string;
}

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (whole, body: string) => {
    if (body === "lt") return "<";
    if (body === "gt") return ">";
    if (body === "amp") return "&";
    if (body === "quot") return '"';
    if (body === "apos") return "'";
    const code = body.startsWith("#x") ? parseInt(body.slice(2), 16) : body.startsWith("#") ? parseInt(body.slice(1), 10) : NaN;
    if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return whole;
    try {
      return String.fromCodePoint(code);
    } catch {
      return whole;
    }
  });
}

function parseXml(input: string): XmlNode {
  let i = 0;
  const n = input.length;
  const fail = (message: string): never => { throw new Error(message); };
  const startsWith = (value: string) => input.startsWith(value, i);

  function skipMisc() {
    for (;;) {
      while (i < n && /\s/.test(input[i])) i++;
      if (startsWith("<!--")) {
        const end = input.indexOf("-->", i + 4);
        if (end < 0) fail("A comment is not closed.");
        i = end + 3;
        continue;
      }
      if (startsWith("<?")) {
        const end = input.indexOf("?>", i + 2);
        if (end < 0) fail("The XML declaration is not closed.");
        i = end + 2;
        continue;
      }
      if (startsWith("<!")) {
        const end = input.indexOf(">", i + 2);
        if (end < 0) fail("A declaration is not closed.");
        i = end + 1;
        continue;
      }
      break;
    }
  }

  function parseElement(): XmlNode {
    if (input[i] !== "<") fail("Expected '<' to start a tag.");
    i++;
    const nameStart = i;
    while (i < n && !/[\s/>]/.test(input[i])) i++;
    const name = input.slice(nameStart, i);
    if (!name) fail("A tag has no name.");
    const attrs: Record<string, string> = Object.create(null);
    for (;;) {
      while (i < n && /\s/.test(input[i])) i++;
      if (i >= n) return fail(`The tag <${name}> is not closed.`);
      if (input[i] === "/" && input[i + 1] === ">") {
        i += 2;
        return { name, attrs, children: [], text: "" };
      }
      if (input[i] === ">") { i++; break; }
      const attrStart = i;
      while (i < n && !/[\s=/>]/.test(input[i])) i++;
      const attrName = input.slice(attrStart, i);
      if (!attrName) return fail(`Check the attributes in <${name}>.`);
      while (i < n && /\s/.test(input[i])) i++;
      if (input[i] !== "=") return fail(`The attribute ${attrName} in <${name}> has no value.`);
      i++;
      while (i < n && /\s/.test(input[i])) i++;
      const quote = input[i];
      if (quote !== '"' && quote !== "'") return fail(`The value of ${attrName} in <${name}> needs quotes.`);
      i++;
      const end = input.indexOf(quote, i);
      if (end < 0) return fail(`The value of ${attrName} in <${name}> is not closed.`);
      attrs[attrName] = decodeEntities(input.slice(i, end));
      i = end + 1;
    }

    const node: XmlNode = { name, attrs, children: [], text: "" };
    let text = "";
    for (;;) {
      if (i >= n) return fail(`The tag <${name}> is not closed. Add </${name}> at the end.`);
      if (startsWith("</")) {
        i += 2;
        const closeStart = i;
        while (i < n && input[i] !== ">") i++;
        const closeName = input.slice(closeStart, i).trim();
        if (input[i] !== ">") fail(`The closing tag </${closeName}> is not closed.`);
        i++;
        if (closeName !== name) fail(`The closing tag </${closeName}> does not match <${name}>.`);
        node.text = text;
        return node;
      }
      if (startsWith("<!--")) {
        const end = input.indexOf("-->", i + 4);
        if (end < 0) fail("A comment is not closed.");
        i = end + 3;
        continue;
      }
      if (startsWith("<![CDATA[")) {
        const end = input.indexOf("]]>", i + 9);
        if (end < 0) fail("A CDATA block is not closed.");
        text += input.slice(i + 9, end);
        i = end + 3;
        continue;
      }
      if (input[i] === "<") {
        node.children.push(parseElement());
        continue;
      }
      const next = input.indexOf("<", i);
      const sliceEnd = next < 0 ? n : next;
      text += decodeEntities(input.slice(i, sliceEnd));
      i = sliceEnd;
    }
  }

  skipMisc();
  if (i >= n) fail("The XML is empty.");
  const root = parseElement();
  skipMisc();
  if (i < n) fail("XML has one root tag. Remove the extra tags after the root.");
  return root;
}

function nodeToValue(node: XmlNode): JsonValue {
  const attrs = Object.entries(node.attrs);
  const text = node.text.trim();
  if (node.children.length === 0 && attrs.length === 0) return text;
  const obj: Record<string, JsonValue> = Object.create(null);
  for (const [key, value] of attrs) obj[`@${key}`] = value;
  if (text) obj["#text"] = text;
  for (const child of node.children) {
    const value = nodeToValue(child);
    const existing = obj[child.name];
    if (existing === undefined) obj[child.name] = value;
    else if (Array.isArray(existing)) existing.push(value);
    else obj[child.name] = [existing, value];
  }
  return obj;
}

export function xmlToJson(input: string): XmlResult {
  if (!input.trim()) return { output: "", error: null };
  try {
    const root = parseXml(input);
    const wrapped: Record<string, JsonValue> = Object.create(null);
    wrapped[root.name] = nodeToValue(root);
    return { output: JSON.stringify(wrapped, null, 2), error: null };
  } catch (err) {
    return { output: "", error: err instanceof Error ? err.message : "This is not valid XML." };
  }
}
