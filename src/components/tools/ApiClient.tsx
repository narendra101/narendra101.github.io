import { useState } from "react";
import { Play, Send, Sparkles, Trash2 } from "lucide-react";
import { ActionButton, CopyButton, CopyIconButton, ErrorPanel, OptionButton, OutputPanel, PaneHeader, accentOf, footerClass } from "./ToolControls";

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"];

interface ApiResponse {
  status: number;
  statusText: string;
  ms: number;
  bytes: number;
  headers: [string, string][];
  body: string;
  contentType: string;
}

function parseHeaders(text: string): { headers: Record<string, string>; error: string | null } {
  const headers: Record<string, string> = {};
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const index = line.indexOf(":");
    if (index <= 0) return { headers, error: `The header line "${line}" is not valid. Use this form: Header-Name: value` };
    headers[line.slice(0, index).trim()] = line.slice(index + 1).trim();
  }
  return { headers, error: null };
}

function statusColor(status: number): string {
  if (status >= 200 && status < 300) return "text-emerald-300";
  if (status >= 300 && status < 400) return "text-sky-300";
  return "text-rose-300";
}

export function ApiClient({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [method, setMethod] = useState("GET");
  const [url, setUrl] = useState("");
  const [headersText, setHeadersText] = useState("");
  const [bodyText, setBodyText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<ApiResponse | null>(null);
  const [sentUrl, setSentUrl] = useState("");

  const bodyAllowed = method !== "GET" && method !== "HEAD";

  const send = async () => {
    setError(null);
    const target = url.trim();
    if (!/^https?:\/\//i.test(target)) {
      setError("Use a full URL that starts with http:// or https://.");
      return;
    }
    try {
      new URL(target);
    } catch {
      setError("This is not a valid URL.");
      return;
    }
    const parsed = parseHeaders(headersText);
    if (parsed.error) {
      setError(parsed.error);
      return;
    }
    const headers: Record<string, string> = { ...parsed.headers };
    const upper = method.toUpperCase();
    const init: RequestInit = { method: upper, headers, cache: "no-store" };
    if (upper !== "GET" && upper !== "HEAD" && bodyText.trim()) {
      init.body = bodyText;
      const hasType = Object.keys(headers).some((key) => key.toLowerCase() === "content-type");
      if (!hasType) headers["Content-Type"] = /^\s*[[{]/.test(bodyText) ? "application/json" : "text/plain";
    }
    setBusy(true);
    const start = performance.now();
    try {
      const res = await fetch(target, { ...init, signal: AbortSignal.timeout(20000) });
      const text = await res.text();
      const ms = Math.round(performance.now() - start);
      const contentType = res.headers.get("content-type") ?? "";
      let body = text;
      if (contentType.includes("json") && text.length < 400000) {
        try {
          body = JSON.stringify(JSON.parse(text), null, 2);
        } catch {
          body = text;
        }
      }
      if (body.length > 300000) body = `${body.slice(0, 300000)}\n… (output shortened for display)`;
      const rows: [string, string][] = [];
      res.headers.forEach((value, key) => rows.push([key, value]));
      rows.sort(([a], [b]) => a.localeCompare(b));
      setResponse({
        status: res.status,
        statusText: res.statusText,
        ms,
        bytes: new Blob([text]).size,
        headers: rows,
        body,
        contentType,
      });
      setSentUrl(target);
    } catch (err) {
      setResponse(null);
      const timedOut = err instanceof DOMException && (err.name === "TimeoutError" || err.name === "AbortError");
      setError(
        timedOut
          ? "The server did not answer within 20 seconds."
          : "The request did not complete. The site may block browser requests (CORS), the URL may be wrong, or the server may be offline. Open the browser console for the exact error.",
      );
    } finally {
      setBusy(false);
    }
  };

  const useSample = () => {
    setMethod("GET");
    setUrl("https://jsonplaceholder.typicode.com/todos/1");
    setHeadersText("Accept: application/json");
    setBodyText("");
    setResponse(null);
    setError(null);
  };

  const clear = () => {
    setUrl("");
    setHeadersText("");
    setBodyText("");
    setResponse(null);
    setError(null);
  };

  const requestText = `${method} ${url}\n${headersText}${bodyAllowed && bodyText ? `\n\n${bodyText}` : ""}`;
  const responseCopy = response ? response.body : "";
  const responseSummary = response
    ? [`${method} ${sentUrl}`, `Status: ${response.status} ${response.statusText}`, `Time: ${response.ms} ms`, `Size: ${response.bytes} bytes`].join("\n")
    : "";

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <ActionButton onClick={() => { void send(); }} disabled={busy || !url.trim()} title="Send the request">
          <Send className="h-3.5 w-3.5" /> {busy ? "Sending…" : "Send"}
        </ActionButton>
        <ActionButton onClick={useSample}>
          <Sparkles className="h-3.5 w-3.5" /> Sample
        </ActionButton>
        <ActionButton onClick={clear} disabled={!url && !headersText && !bodyText && !response && !error}>
          <Trash2 className="h-3.5 w-3.5" /> Clear
        </ActionButton>
        <CopyButton text={responseCopy} label="Copy body" className="ml-auto" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label="Request">
            <CopyIconButton text={requestText} title="Copy request" />
          </PaneHeader>
          <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 md:h-96">
            <div className="mb-4 flex flex-wrap gap-2">
              {METHODS.map((value) => (
                <OptionButton key={value} active={method === value} accent={accent} onClick={() => setMethod(value)}>
                  {value}
                </OptionButton>
              ))}
            </div>
            <label className="block">
              <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[.16em] text-white/40">URL</span>
              <input
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                spellCheck={false}
                autoComplete="off"
                aria-label="Request URL"
                placeholder="https://api.example.com/items"
                className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 font-mono text-xs text-white/85 outline-none transition placeholder:text-white/25 focus:border-white/25"
              />
            </label>
            <label className="mt-4 block">
              <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Headers (one per line)</span>
              <textarea
                value={headersText}
                onChange={(event) => setHeadersText(event.target.value)}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                aria-label="Request headers"
                placeholder={"Authorization: Bearer token\nAccept: application/json"}
                className="h-20 w-full resize-y rounded-lg border border-white/10 bg-black/40 p-3 font-mono text-xs leading-relaxed text-white/85 outline-none transition placeholder:text-white/25 focus:border-white/25"
              />
            </label>
            <label className="mt-4 block">
              <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[.16em] text-white/40">
                Body {bodyAllowed ? "" : "(not used with GET or HEAD)"}
              </span>
              <textarea
                value={bodyText}
                onChange={(event) => setBodyText(event.target.value)}
                disabled={!bodyAllowed}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                aria-label="Request body"
                placeholder={'{"name": "example"}'}
                className="h-24 w-full resize-y rounded-lg border border-white/10 bg-black/40 p-3 font-mono text-xs leading-relaxed text-white/85 outline-none transition placeholder:text-white/25 focus:border-white/25 disabled:cursor-not-allowed disabled:opacity-35"
              />
            </label>
            <p className="mt-3 text-xs leading-relaxed text-white/40">
              Requests go directly from your browser. The site must allow cross-origin requests (CORS). JSON bodies
              get a JSON content type when you do not set one.
            </p>
            {error && <p className="mt-3 text-xs leading-relaxed text-rose-300">{error}</p>}
          </div>
        </div>

        <div>
          <PaneHeader label="Response">
            <CopyIconButton text={responseCopy || responseSummary} title="Copy response body" />
          </PaneHeader>
          {response && (
            <p className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-white/55">
              <span className={statusColor(response.status)}>{response.status} {response.statusText}</span>
              <span>{response.ms} ms</span>
              <span>{response.bytes.toLocaleString()} bytes</span>
              {response.contentType && <span className="truncate">{response.contentType}</span>}
            </p>
          )}
          <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 md:h-96">
            {error && !response ? (
              <div className="flex h-full items-center justify-center">
                <p className="max-w-sm text-center font-mono text-xs leading-relaxed text-rose-200/80">{error}</p>
              </div>
            ) : !response ? (
              <div className="flex h-full items-center justify-center">
                <p className="font-mono text-xs text-white/25">Press Send to see the response.</p>
              </div>
            ) : (
              <>
                <OutputPanel height="h-40 md:h-48">{response.body || "(empty body)"}</OutputPanel>
                <p className="mt-4 mb-2 font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Response headers</p>
                <div className="grid gap-1 font-mono text-[11px]">
                  {response.headers.length === 0 ? (
                    <p className="text-white/35">No response headers are visible.</p>
                  ) : (
                    response.headers.map(([key, value]) => (
                      <div key={key} className="flex gap-2 break-all">
                        <span className="shrink-0 text-white/45">{key}:</span>
                        <span className="text-white/75">{value}</span>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <p className={footerClass}>Requests run from your browser · Target sites must allow CORS</p>
    </div>
  );
}
