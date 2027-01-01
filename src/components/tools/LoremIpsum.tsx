import { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { lorem, type LoremUnit } from "./lorem";
import { ActionButton, CopyButton, CopyIconButton, OptionButton, OutputPanel, PaneHeader, accentOf, footerClass } from "./ToolControls";

const UNITS: { id: LoremUnit; label: string }[] = [
  { id: "paragraphs", label: "Paragraphs" },
  { id: "sentences", label: "Sentences" },
  { id: "words", label: "Words" },
];

const COUNTS: Record<LoremUnit, number[]> = {
  paragraphs: [1, 2, 3, 5],
  sentences: [1, 3, 5, 10],
  words: [10, 25, 50, 100],
};

const miniToggle = (active: boolean) =>
  "rounded-full border px-3 py-2 text-xs font-semibold transition " +
  (active ? "border-white/40 bg-white/10 text-white" : "border-white/10 text-white/60 hover:border-white/25 hover:text-white");

export function LoremIpsum({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [unit, setUnit] = useState<LoremUnit>("paragraphs");
  const [count, setCount] = useState(3);
  const [classic, setClassic] = useState(true);
  const [round, setRound] = useState(0);

  const text = useMemo(() => {
    void round;
    return lorem(unit, count, classic);
  }, [unit, count, classic, round]);

  const unitLabel = UNITS.find((item) => item.id === unit)?.label.toLowerCase() ?? unit;
  const settings = `Unit: ${unitLabel}\nCount: ${count}\nClassic opening: ${classic ? "yes" : "no"}`;
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  const pickUnit = (next: LoremUnit) => {
    setUnit(next);
    setCount(COUNTS[next][0]);
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {UNITS.map((item) => (
          <OptionButton key={item.id} active={unit === item.id} accent={accent} onClick={() => pickUnit(item.id)}>
            {item.label}
          </OptionButton>
        ))}
        <span className="mx-1 hidden h-5 w-px bg-white/10 sm:block" />
        {COUNTS[unit].map((value) => (
          <button key={value} type="button" onClick={() => setCount(value)} aria-pressed={count === value} className={miniToggle(count === value)}>
            {value}
          </button>
        ))}
        <span className="mx-1 hidden h-5 w-px bg-white/10 sm:block" />
        <button
          type="button"
          onClick={() => setClassic((value) => !value)}
          aria-pressed={classic}
          title="Start with “Lorem ipsum dolor sit amet…”"
          className={"rounded-full border px-3 py-2 text-xs font-semibold transition " + (classic ? "border-orange-200/50 bg-orange-200/10 text-orange-100" : "border-white/10 text-white/60 hover:border-white/25 hover:text-white")}
        >
          Classic opening
        </button>
        <ActionButton onClick={() => setRound((value) => value + 1)}>
          <RefreshCw className="h-3.5 w-3.5" /> New text
        </ActionButton>
        <CopyButton text={text} label="Copy text" className="ml-auto" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label="Settings">
            <CopyIconButton text={settings} title="Copy settings" />
          </PaneHeader>
          <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-5 md:h-96">
            <div className="grid gap-5">
              <div>
                <p className="mb-2 font-mono text-[10px] uppercase tracking-[.16em] text-white/40">What to make</p>
                <p className="text-sm text-white/70">{count} {count === 1 ? unitLabel.replace(/s$/, "") : unitLabel}</p>
              </div>
              <div>
                <p className="mb-2 font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Classic opening</p>
                <p className="text-sm leading-relaxed text-white/70">
                  {classic ? "Yes. The text starts with “Lorem ipsum dolor sit amet…”." : "No. Every sentence is random."}
                </p>
              </div>
              <div>
                <p className="mb-2 font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Words</p>
                <p className="text-sm text-white/70">{words.toLocaleString()}</p>
              </div>
              <p className="text-xs leading-relaxed text-white/40">
                Placeholder text has no meaning. Use it for layouts and mockups.
              </p>
            </div>
          </div>
        </div>

        <div>
          <PaneHeader label="Placeholder text">
            <CopyIconButton text={text} title="Copy text" />
          </PaneHeader>
          <OutputPanel>{text}</OutputPanel>
        </div>
      </div>

      <p className={footerClass}>
        {text.length.toLocaleString()} characters out · Runs in your browser
      </p>
    </div>
  );
}
