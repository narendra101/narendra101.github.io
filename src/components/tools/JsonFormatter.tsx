import { useMemo, useState } from "react";
import { Minimize2, Sparkles, Trash2, WrapText } from "lucide-react";
import { ActionButton, CopyButton, CopyIconButton, ErrorPanel, OptionButton, OutputPanel, PaneHeader, StatusBadge, accentOf, footerClass, textareaClass } from "./ToolControls";

type Mode = "format" | "minify";

const SAMPLE = `{"name":"Narendra Anyam","role":"AI and Full Stack Developer","stack":["React","TypeScript","Python"],"tools":{"json":true,"yaml":false},"experience":[{"company":"Acme","years":4},{"company":"Globex","years":2}]}`;

function run(raw: string, mode: Mode): { output: string; error: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) return { output: "", error: null };
  try {
    const parsed = JSON.parse(trimmed);
    const output = mode === "minify" ? JSON.stringify(parsed) : JSON.stringify(parsed, null, 2);
    return { output, error: null };
  } catch (err) {
    return { output: "", error: err instanceof Error ? err.message : "This is not valid JSON." };
  }
}

export function JsonFormatter({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<Mode>("format");

  const result = useMemo(() => run(input, mode), [input, mode]);
  const bytes = useMemo(() => new TextEncoder().encode(input).length, [input]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <OptionButton active={mode === "format"} accent={accent} onClick={() => setMode("format")}>
          <WrapText className="h-3.5 w-3.5" /> Format
        </OptionButton>
        <OptionButton active={mode === "minify"} accent={accent} onClick={() => setMode("minify")}>
          <Minimize2 className="h-3.5 w-3.5" /> Minify
        </OptionButton>
        <span className="mx-1 hidden h-5 w-px bg-white/10 sm:block" />
        <ActionButton onClick={() => setInput(SAMPLE)}>
          <Sparkles className="h-3.5 w-3.5" /> Sample
        </ActionButton>
        <ActionButton onClick={() => setInput("")} disabled={!input}>
          <Trash2 className="h-3.5 w-3.5" /> Clear
        </ActionButton>
        <CopyButton text={result.output} label="Copy output" className="ml-auto" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label="Input">
            <CopyIconButton text={input} title="Copy input" />
          </PaneHeader>
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            spellCheck={false}
            aria-label="Input"
            placeholder='Paste JSON here, for example {"hello":"world"}'
            className={textareaClass}
          />
        </div>

        <div>
          <PaneHeader label="Output">
            {result.error ? (
              <StatusBadge error>Invalid JSON</StatusBadge>
            ) : result.output ? (
              <StatusBadge>Valid JSON</StatusBadge>
            ) : null}
            <CopyIconButton text={result.output} title="Copy output" />
          </PaneHeader>

          {result.error ? (
            <ErrorPanel message={result.error} />
          ) : (
            <OutputPanel>
              {result.output || <span className="text-white/25">The formatted result appears here as you type.</span>}
            </OutputPanel>
          )}
        </div>
      </div>

      <p className={footerClass}>
        {bytes.toLocaleString()} {bytes === 1 ? "byte" : "bytes"} in
        {result.output ? ` · ${result.output.length.toLocaleString()} characters out` : ""} · Runs in your browser
      </p>
    </div>
  );
}
