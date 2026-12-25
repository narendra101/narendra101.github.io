import { useMemo, useState } from "react";
import { Sparkles, Trash2 } from "lucide-react";
import { jsonToYaml, yamlToJson } from "./yaml";
import { ActionButton, CopyButton, CopyIconButton, ErrorPanel, OptionButton, OutputPanel, PaneHeader, StatusBadge, accentOf, footerClass, textareaClass } from "./ToolControls";

type Mode = "to-yaml" | "to-json";

const SAMPLE_JSON = `{"name":"Narendra Anyam","role":"AI and Full Stack Developer","stack":["React","TypeScript","Python"],"tools":{"json":true,"yaml":true},"experience":[{"company":"Acme","years":4},{"company":"Globex","years":2}]}`;

const SAMPLE_YAML = `name: Narendra Anyam
role: AI and Full Stack Developer
stack:
  - React
  - TypeScript
  - Python
tools:
  json: true
  yaml: true
experience:
  - company: Acme
    years: 4
  - company: Globex
    years: 2
`;

export function JsonYaml({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<Mode>("to-yaml");

  const toYaml = mode === "to-yaml";
  const result = useMemo(() => (toYaml ? jsonToYaml(input) : yamlToJson(input)), [input, toYaml]);
  const bytes = useMemo(() => new TextEncoder().encode(input).length, [input]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <OptionButton active={mode === "to-yaml"} accent={accent} onClick={() => setMode("to-yaml")}>JSON → YAML</OptionButton>
        <OptionButton active={mode === "to-json"} accent={accent} onClick={() => setMode("to-json")}>YAML → JSON</OptionButton>
        <span className="mx-1 hidden h-5 w-px bg-white/10 sm:block" />
        <ActionButton onClick={() => setInput(toYaml ? SAMPLE_JSON : SAMPLE_YAML)}>
          <Sparkles className="h-3.5 w-3.5" /> Sample
        </ActionButton>
        <ActionButton onClick={() => setInput("")} disabled={!input}>
          <Trash2 className="h-3.5 w-3.5" /> Clear
        </ActionButton>
        <CopyButton text={result.output} label="Copy output" className="ml-auto" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label={toYaml ? "JSON input" : "YAML input"}>
            <CopyIconButton text={input} title="Copy input" />
          </PaneHeader>
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            spellCheck={false}
            aria-label={toYaml ? "JSON input" : "YAML input"}
            placeholder={toYaml ? 'Paste JSON here, for example {"hello":"world"}' : "Paste YAML here, for example hello: world"}
            className={textareaClass}
          />
        </div>

        <div>
          <PaneHeader label={toYaml ? "YAML output" : "JSON output"}>
            {result.error ? (
              <StatusBadge error>Invalid {toYaml ? "JSON" : "YAML"}</StatusBadge>
            ) : result.output ? (
              <StatusBadge>Valid {toYaml ? "YAML" : "JSON"}</StatusBadge>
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
