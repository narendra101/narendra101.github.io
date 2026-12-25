import { useMemo, useState } from "react";
import { Sparkles, Trash2 } from "lucide-react";
import { jsonToCsv, csvToJson } from "./csv";
import { ActionButton, CopyButton, CopyIconButton, ErrorPanel, OptionButton, OutputPanel, PaneHeader, StatusBadge, accentOf, footerClass, textareaClass } from "./ToolControls";

type Mode = "to-csv" | "to-json";

const SAMPLE_JSON = `[{"name":"Narendra Anyam","role":"AI and Full Stack Developer","stack":"React, TypeScript, Python","years":6},{"name":"Ada Lovelace","role":"Mathematician","stack":"Analytical Engine","years":10}]`;

const SAMPLE_CSV = `name,role,stack,years
Narendra Anyam,AI and Full Stack Developer,"React, TypeScript, Python",6
Ada Lovelace,Mathematician,Analytical Engine,10
`;

export function JsonCsv({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<Mode>("to-csv");

  const toCsv = mode === "to-csv";
  const result = useMemo(() => (toCsv ? jsonToCsv(input) : csvToJson(input)), [input, toCsv]);
  const bytes = useMemo(() => new TextEncoder().encode(input).length, [input]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <OptionButton active={mode === "to-csv"} accent={accent} onClick={() => setMode("to-csv")}>JSON → CSV</OptionButton>
        <OptionButton active={mode === "to-json"} accent={accent} onClick={() => setMode("to-json")}>CSV → JSON</OptionButton>
        <span className="mx-1 hidden h-5 w-px bg-white/10 sm:block" />
        <ActionButton onClick={() => setInput(toCsv ? SAMPLE_JSON : SAMPLE_CSV)}>
          <Sparkles className="h-3.5 w-3.5" /> Sample
        </ActionButton>
        <ActionButton onClick={() => setInput("")} disabled={!input}>
          <Trash2 className="h-3.5 w-3.5" /> Clear
        </ActionButton>
        <CopyButton text={result.output} label="Copy output" className="ml-auto" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label={toCsv ? "JSON input" : "CSV input"}>
            <CopyIconButton text={input} title="Copy input" />
          </PaneHeader>
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            spellCheck={false}
            aria-label={toCsv ? "JSON input" : "CSV input"}
            placeholder={toCsv ? 'Paste JSON here, for example [{"name":"Ada","age":36}]' : "Paste CSV here with a header row, for example name,age"}
            className={textareaClass}
          />
        </div>

        <div>
          <PaneHeader label={toCsv ? "CSV output" : "JSON output"}>
            {result.error ? (
              <StatusBadge error>Invalid {toCsv ? "JSON" : "CSV"}</StatusBadge>
            ) : result.output ? (
              <StatusBadge>Valid {toCsv ? "CSV" : "JSON"}</StatusBadge>
            ) : null}
            <CopyIconButton text={result.output} title="Copy output" />
          </PaneHeader>

          {result.error ? (
            <ErrorPanel message={result.error} />
          ) : (
            <OutputPanel>
              {result.output || <span className="text-white/25">The converted result appears here as you type.</span>}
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
