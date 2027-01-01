import { useMemo, useState } from "react";
import { Sparkles, Trash2 } from "lucide-react";
import { ActionButton, CopyButton, CopyIconButton, ErrorPanel, OptionButton, OutputPanel, PaneHeader, StatusBadge, accentOf, footerClass, textareaClass } from "./ToolControls";

type Mode = "encode" | "decode";

const SAMPLE_ENCODE = "https://example.com/search?q=hello world&lang=en";
const SAMPLE_DECODE = "https%3A%2F%2Fexample.com%2Fsearch%3Fq%3Dhello%20world%26lang%3Den";

function safeDecode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

function queryOf(raw: string): string {
  const text = raw.trim();
  const mark = text.indexOf("?");
  if (mark >= 0) return text.slice(mark + 1);
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) return "";
  if (text.includes("=")) return text;
  return "";
}

function parseQuery(raw: string): { key: string; value: string }[] {
  const query = queryOf(raw);
  if (!query) return [];
  const clean = query.split("#")[0];
  const pairs: { key: string; value: string }[] = [];
  for (const part of clean.split("&")) {
    if (!part) continue;
    const eq = part.indexOf("=");
    const rawKey = eq < 0 ? part : part.slice(0, eq);
    const rawValue = eq < 0 ? "" : part.slice(eq + 1);
    pairs.push({ key: safeDecode(rawKey.replace(/\+/g, " ")), value: safeDecode(rawValue.replace(/\+/g, " ")) });
  }
  return pairs;
}

export function UrlEncoder({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<Mode>("encode");

  const result = useMemo(() => {
    if (!input) return { output: "", error: null as string | null };
    if (mode === "encode") return { output: encodeURIComponent(input), error: null };
    try {
      return { output: decodeURIComponent(input), error: null };
    } catch {
      return { output: "", error: "This text has a broken escape code, like %ZZ. Check the input." };
    }
  }, [input, mode]);

  const params = useMemo(() => parseQuery(mode === "decode" ? safeDecode(input) : input), [input, mode]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <OptionButton active={mode === "encode"} accent={accent} onClick={() => setMode("encode")}>Encode</OptionButton>
        <OptionButton active={mode === "decode"} accent={accent} onClick={() => setMode("decode")}>Decode</OptionButton>
        <span className="mx-1 hidden h-5 w-px bg-white/10 sm:block" />
        <ActionButton onClick={() => setInput(mode === "encode" ? SAMPLE_ENCODE : SAMPLE_DECODE)}>
          <Sparkles className="h-3.5 w-3.5" /> Sample
        </ActionButton>
        <ActionButton onClick={() => setInput("")} disabled={!input}>
          <Trash2 className="h-3.5 w-3.5" /> Clear
        </ActionButton>
        <CopyButton text={result.output} label="Copy output" className="ml-auto" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label={mode === "encode" ? "Text or URL input" : "Encoded input"}>
            <CopyIconButton text={input} title="Copy input" />
          </PaneHeader>
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            spellCheck={false}
            aria-label={mode === "encode" ? "Text or URL input" : "Encoded input"}
            placeholder={mode === "encode" ? "Type or paste a URL or text to encode." : "Paste encoded text to decode."}
            className={textareaClass}
          />
        </div>

        <div>
          <PaneHeader label={mode === "encode" ? "Encoded output" : "Decoded output"}>
            {result.error ? (
              <StatusBadge error>Invalid escape code</StatusBadge>
            ) : result.output ? (
              <StatusBadge>{mode === "encode" ? "Encoded" : "Decoded"}</StatusBadge>
            ) : null}
            <CopyIconButton text={result.output} title="Copy output" />
          </PaneHeader>

          {result.error ? (
            <ErrorPanel message={result.error} />
          ) : (
            <OutputPanel>
              {result.output || <span className="text-white/25">The result appears here as you type.</span>}
            </OutputPanel>
          )}
        </div>
      </div>

      {params.length > 0 && (
        <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.02] p-5">
          <p className="mb-4 font-mono text-[10px] uppercase tracking-[.16em] text-white/40">
            Query parameters ({params.length})
          </p>
          <div className="grid gap-2">
            {params.map((param, index) => (
              <div key={`${param.key}-${index}`} className="grid gap-1 rounded-xl border border-white/[.06] bg-black/25 px-4 py-3 sm:grid-cols-[.4fr_1fr] sm:gap-4">
                <span className="break-all font-mono text-xs text-orange-200/80">{param.key || "(no key)"}</span>
                <span className="break-all font-mono text-xs text-white/75">{param.value || "(empty)"}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <p className={footerClass}>
        {input.length.toLocaleString()} characters in
        {result.output ? ` · ${result.output.length.toLocaleString()} characters out` : ""} · Runs in your browser
      </p>
    </div>
  );
}
