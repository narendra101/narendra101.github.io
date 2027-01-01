import { useMemo, useState } from "react";
import { Sparkles, Trash2 } from "lucide-react";
import { base64UrlEncode, base64UrlToText } from "./encoding";
import { ActionButton, CopyButton, CopyIconButton, ErrorPanel, OutputPanel, PaneHeader, StatusBadge, footerClass } from "./ToolControls";

const SAMPLE = [
  base64UrlEncode({ alg: "HS256", typ: "JWT" }),
  base64UrlEncode({ sub: "1234567890", name: "Narendra Anyam", role: "developer", iat: 1700000000, exp: 1900000000 }),
  "c2lnbmF0dXJlLWRlbW8",
].join(".");

interface JwtInfo {
  label: string;
  value: string;
  state?: "ok" | "warn";
}

interface JwtResult {
  header: string;
  payload: string;
  info: JwtInfo[];
  error: string | null;
}

function formatTime(seconds: number): string {
  const date = new Date(seconds * 1000);
  if (Number.isNaN(date.getTime())) return String(seconds);
  return date.toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

function decodePart(part: string, name: string): Record<string, unknown> {
  let text: string;
  try {
    text = base64UrlToText(part);
  } catch {
    throw new Error(`The ${name} is not valid Base64 text.`);
  }
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error(`The ${name} is not valid JSON.`);
  }
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`The ${name} must be a JSON object.`);
  }
  return value as Record<string, unknown>;
}

function decodeToken(raw: string): JwtResult {
  const empty: JwtResult = { header: "", payload: "", info: [], error: null };
  const token = raw.trim();
  if (!token) return empty;
  const parts = token.split(".");
  if (parts.length !== 3) return { ...empty, error: "A JWT has three parts separated by dots. Check the token." };
  try {
    const header = decodePart(parts[0], "header");
    const payload = decodePart(parts[1], "payload");
    const info: JwtInfo[] = [];
    if (typeof header.alg === "string") info.push({ label: "Algorithm", value: header.alg });
    if (typeof header.typ === "string") info.push({ label: "Type", value: header.typ });
    for (const [key, value] of Object.entries(payload)) {
      if ((key === "exp" || key === "iat" || key === "nbf") && typeof value === "number") {
        const when = formatTime(value);
        if (key === "exp") {
          const expired = value * 1000 <= Date.now();
          info.push({ label: "Expires", value: `${when}${expired ? " · expired" : " · still valid"}`, state: expired ? "warn" : "ok" });
        } else {
          info.push({ label: key === "iat" ? "Issued at" : "Not before", value: when });
        }
      } else {
        info.push({ label: key, value: typeof value === "string" ? value : JSON.stringify(value) });
      }
    }
    return { header: JSON.stringify(header, null, 2), payload: JSON.stringify(payload, null, 2), info, error: null };
  } catch (err) {
    return { ...empty, error: err instanceof Error ? err.message : "This is not a valid JWT." };
  }
}

export function JwtDecoder() {
  const [input, setInput] = useState("");
  const result = useMemo(() => decodeToken(input), [input]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <ActionButton onClick={() => setInput(SAMPLE)}>
          <Sparkles className="h-3.5 w-3.5" /> Sample
        </ActionButton>
        <ActionButton onClick={() => setInput("")} disabled={!input}>
          <Trash2 className="h-3.5 w-3.5" /> Clear
        </ActionButton>
        <CopyButton text={result.payload} label="Copy payload" className="ml-auto" />
      </div>

      <div>
        <PaneHeader label="Token">
          <CopyIconButton text={input} title="Copy input" />
        </PaneHeader>
        <textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          spellCheck={false}
          aria-label="Token"
          placeholder="Paste a JWT here: header.payload.signature"
          className="h-36 w-full resize-y rounded-xl border border-white/10 bg-black/40 p-4 font-mono text-xs leading-relaxed text-white/85 outline-none transition placeholder:text-white/25 focus:border-white/25"
        />
      </div>

      <p className="mt-3 font-mono text-[10px] uppercase tracking-[.14em] text-white/35">
        This tool reads the token only. It does not check the signature.
      </p>

      {result.error && (
        <div className="mt-4">
          <ErrorPanel message={result.error} />
        </div>
      )}

      {result.payload && (
        <>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div>
              <PaneHeader label="Header">
                <StatusBadge>Decoded</StatusBadge>
                <CopyIconButton text={result.header} title="Copy header" />
              </PaneHeader>
              <OutputPanel height="h-56">{result.header}</OutputPanel>
            </div>
            <div>
              <PaneHeader label="Payload">
                <CopyIconButton text={result.payload} title="Copy payload" />
              </PaneHeader>
              <OutputPanel height="h-56">{result.payload}</OutputPanel>
            </div>
          </div>

          {result.info.length > 0 && (
            <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.02] p-5">
              <p className="mb-4 font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Claims</p>
              <div className="grid gap-2">
                {result.info.map((item, index) => (
                  <div key={`${item.label}-${index}`} className="grid gap-1 rounded-xl border border-white/[.06] bg-black/25 px-4 py-3 sm:grid-cols-[.35fr_1fr] sm:gap-4">
                    <span className="font-mono text-xs text-orange-200/80">{item.label}</span>
                    <span className={"break-all font-mono text-xs " + (item.state === "warn" ? "text-rose-300" : item.state === "ok" ? "text-emerald-300" : "text-white/75")}>{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <p className={footerClass}>
        {input.length.toLocaleString()} characters in · Runs in your browser
      </p>
    </div>
  );
}
