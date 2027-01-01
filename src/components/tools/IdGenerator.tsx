import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { generateIds } from "./ids";
import { ActionButton, CopyButton, OptionButton, OutputPanel, PaneHeader, accentOf, footerClass } from "./ToolControls";

type Kind = "uuid" | "ulid" | "nanoid";

const KIND_LABEL: Record<Kind, string> = { uuid: "UUID v4", ulid: "ULID", nanoid: "Nano ID" };
const COUNT_OPTIONS = [1, 5, 10, 25];

export function IdGenerator({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [kind, setKind] = useState<Kind>("uuid");
  const [count, setCount] = useState(5);
  const [ids, setIds] = useState<string[]>([]);
  const [round, setRound] = useState(0);

  useEffect(() => {
    setIds(generateIds(kind, count));
  }, [kind, count, round]);

  const output = ids.join("\n");

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(Object.keys(KIND_LABEL) as Kind[]).map((value) => (
          <OptionButton key={value} active={kind === value} accent={accent} onClick={() => setKind(value)}>
            {KIND_LABEL[value]}
          </OptionButton>
        ))}
        <span className="mx-1 hidden h-5 w-px bg-white/10 sm:block" />
        {COUNT_OPTIONS.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setCount(value)}
            aria-pressed={count === value}
            className={"rounded-full border px-3 py-2 text-xs font-semibold transition " + (count === value ? "border-white/40 bg-white/10 text-white" : "border-white/10 text-white/60 hover:border-white/25 hover:text-white")}
          >
            {value}
          </button>
        ))}
        <ActionButton onClick={() => setRound((value) => value + 1)}>
          <RefreshCw className="h-3.5 w-3.5" /> New set
        </ActionButton>
        <CopyButton text={output} label="Copy output" className="ml-auto" />
      </div>

      <PaneHeader label={`${KIND_LABEL[kind]} · ${count} ${count === 1 ? "value" : "values"}`}>
        <span className="font-mono text-[10px] uppercase tracking-wider text-white/30">New values make a fresh set</span>
      </PaneHeader>
      <OutputPanel>
        {output || <span className="text-white/25">Values appear here.</span>}
      </OutputPanel>

      <p className={footerClass}>
        {ids.length.toLocaleString()} {ids.length === 1 ? "value" : "values"} · Random values from your browser
      </p>
    </div>
  );
}
