import { useMemo, useState } from "react";
import { Sparkles, Trash2 } from "lucide-react";
import { ActionButton, CopyButton, CopyIconButton, OutputPanel, PaneHeader, accentOf, footerClass, textareaClass } from "./ToolControls";

type Operation =
  | "upper" | "lower" | "title" | "sentence" | "camel" | "snake" | "kebab"
  | "sort-asc" | "sort-desc" | "reverse" | "dedupe" | "remove-empty" | "trim";

const CASE_OPERATIONS: { id: Operation; label: string }[] = [
  { id: "upper", label: "UPPERCASE" },
  { id: "lower", label: "lowercase" },
  { id: "title", label: "Title Case" },
  { id: "sentence", label: "Sentence case" },
  { id: "camel", label: "camelCase" },
  { id: "snake", label: "snake_case" },
  { id: "kebab", label: "kebab-case" },
];

const LINE_OPERATIONS: { id: Operation; label: string }[] = [
  { id: "sort-asc", label: "Sort A→Z" },
  { id: "sort-desc", label: "Sort Z→A" },
  { id: "reverse", label: "Reverse lines" },
  { id: "dedupe", label: "Remove duplicates" },
  { id: "remove-empty", label: "Remove empty lines" },
  { id: "trim", label: "Trim lines" },
];

const SAMPLE = "  Hello World from the tools page  \nsecond line with MixedCase words\nsecond line with MixedCase words\n";

function splitWords(text: string): string[] {
  return text.replace(/([a-z0-9])([A-Z])/g, "$1 $2").split(/[^A-Za-z0-9]+/).filter(Boolean);
}

function applyOperation(text: string, operation: Operation): string {
  switch (operation) {
    case "upper": return text.toUpperCase();
    case "lower": return text.toLowerCase();
    case "title": return text.replace(/\b\p{L}[\p{L}']*/gu, (word) => word[0].toUpperCase() + word.slice(1).toLowerCase());
    case "sentence": return text.toLowerCase().replace(/(^\s*[a-z])|([.!?]\s+[a-z])/g, (part) => part.toUpperCase());
    case "camel": {
      const words = splitWords(text).map((word) => word.toLowerCase());
      return words.map((word, index) => (index === 0 ? word : word[0].toUpperCase() + word.slice(1))).join("");
    }
    case "snake": return splitWords(text).map((word) => word.toLowerCase()).join("_");
    case "kebab": return splitWords(text).map((word) => word.toLowerCase()).join("-");
    case "sort-asc": return text.split(/\r?\n/).slice().sort((a, b) => a.localeCompare(b)).join("\n");
    case "sort-desc": return text.split(/\r?\n/).slice().sort((a, b) => b.localeCompare(a)).join("\n");
    case "reverse": return text.split(/\r?\n/).reverse().join("\n");
    case "dedupe": return Array.from(new Set(text.split(/\r?\n/))).join("\n");
    case "remove-empty": return text.split(/\r?\n/).filter((line) => line.trim() !== "").join("\n");
    case "trim": return text.split(/\r?\n/).map((line) => line.trim()).join("\n");
  }
}

function statsOf(text: string) {
  const characters = text.length;
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const lines = text ? text.split(/\r?\n/).length : 0;
  const sentences = (text.match(/[.!?]+(?=\s|$)/g) ?? []).length;
  return [
    { label: "Characters", value: characters },
    { label: "Words", value: words },
    { label: "Lines", value: lines },
    { label: "Sentences", value: sentences },
  ];
}

export function TextTools({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [input, setInput] = useState("");
  const [operation, setOperation] = useState<Operation | null>(null);

  const output = useMemo(() => (operation ? applyOperation(input, operation) : input), [input, operation]);
  const stats = useMemo(() => statsOf(input), [input]);

  const opButton = (item: { id: Operation; label: string }) => {
    const active = operation === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => setOperation(active ? null : item.id)}
        aria-pressed={active}
        className="rounded-full border px-3 py-1.5 text-[11px] font-semibold transition"
        style={active ? { backgroundColor: accent, borderColor: accent, color: "#101113" } : undefined}
      >
        {item.label}
      </button>
    );
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <ActionButton onClick={() => { setInput(SAMPLE); setOperation(null); }}>
          <Sparkles className="h-3.5 w-3.5" /> Sample
        </ActionButton>
        <ActionButton onClick={() => { setInput(""); setOperation(null); }} disabled={!input}>
          <Trash2 className="h-3.5 w-3.5" /> Clear
        </ActionButton>
        <CopyButton text={output} label="Copy output" className="ml-auto" />
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 font-mono text-[10px] uppercase tracking-[.16em] text-white/35">Case</span>
        {CASE_OPERATIONS.map(opButton)}
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 font-mono text-[10px] uppercase tracking-[.16em] text-white/35">Lines</span>
        {LINE_OPERATIONS.map(opButton)}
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
            placeholder="Type or paste text to change."
            className={textareaClass}
          />
        </div>

        <div>
          <PaneHeader label={operation ? `Output · ${[...CASE_OPERATIONS, ...LINE_OPERATIONS].find((item) => item.id === operation)?.label ?? ""}` : "Output"}>
            <CopyIconButton text={output} title="Copy output" />
          </PaneHeader>
          <OutputPanel>
            {output || <span className="text-white/25">The changed text appears here as you type.</span>}
          </OutputPanel>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((item) => (
          <div key={item.label} className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
            <p className="font-mono text-[10px] uppercase tracking-[.14em] text-white/35">{item.label}</p>
            <p className="mt-1 text-xl font-semibold text-white/85">{item.value.toLocaleString()}</p>
          </div>
        ))}
      </div>

      <p className={footerClass}>Runs in your browser</p>
    </div>
  );
}
