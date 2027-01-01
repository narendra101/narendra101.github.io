import { useMemo, useState } from "react";
import { Sparkles, Trash2 } from "lucide-react";
import { jsonToXml, xmlToJson } from "./xml";
import { ActionButton, CopyButton, CopyIconButton, ErrorPanel, OptionButton, OutputPanel, PaneHeader, StatusBadge, accentOf, footerClass, textareaClass } from "./ToolControls";

type Mode = "to-xml" | "to-json";

const SAMPLE_JSON = `{"book":{"@id":"b1","title":"Clean Code","author":"Robert C. Martin","tags":["code","craft"],"price":42,"inStock":true}}`;

const SAMPLE_XML = `<book id="b1">
  <title>Clean Code</title>
  <author>Robert C. Martin</author>
  <tags>code</tags>
  <tags>craft</tags>
  <price>42</price>
  <inStock>true</inStock>
</book>
`;

export function JsonXml({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<Mode>("to-xml");

  const toXml = mode === "to-xml";
  const result = useMemo(() => (toXml ? jsonToXml(input) : xmlToJson(input)), [input, toXml]);
  const bytes = useMemo(() => new TextEncoder().encode(input).length, [input]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <OptionButton active={mode === "to-xml"} accent={accent} onClick={() => setMode("to-xml")}>JSON → XML</OptionButton>
        <OptionButton active={mode === "to-json"} accent={accent} onClick={() => setMode("to-json")}>XML → JSON</OptionButton>
        <span className="mx-1 hidden h-5 w-px bg-white/10 sm:block" />
        <ActionButton onClick={() => setInput(toXml ? SAMPLE_JSON : SAMPLE_XML)}>
          <Sparkles className="h-3.5 w-3.5" /> Sample
        </ActionButton>
        <ActionButton onClick={() => setInput("")} disabled={!input}>
          <Trash2 className="h-3.5 w-3.5" /> Clear
        </ActionButton>
        <CopyButton text={result.output} label="Copy output" className="ml-auto" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label={toXml ? "JSON input" : "XML input"}>
            <CopyIconButton text={input} title="Copy input" />
          </PaneHeader>
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            spellCheck={false}
            aria-label={toXml ? "JSON input" : "XML input"}
            placeholder={toXml ? 'Paste JSON here, for example {"book":{"title":"Clean Code"}}' : "Paste XML here, for example <book><title>Clean Code</title></book>"}
            className={textareaClass}
          />
        </div>

        <div>
          <PaneHeader label={toXml ? "XML output" : "JSON output"}>
            {result.error ? (
              <StatusBadge error>Invalid {toXml ? "JSON" : "XML"}</StatusBadge>
            ) : result.output ? (
              <StatusBadge>Valid {toXml ? "XML" : "JSON"}</StatusBadge>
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
