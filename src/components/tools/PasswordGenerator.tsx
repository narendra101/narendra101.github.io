import { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { generatePassword, PASSWORD_GROUP_META, type PasswordOptions } from "./passwordGen";
import { ActionButton, CopyButton, CopyIconButton, OptionButton, OutputPanel, PaneHeader, accentOf, footerClass } from "./ToolControls";

const DEFAULTS: PasswordOptions = { length: 20, lower: true, upper: true, digits: true, symbols: true, noLookalike: false };
const COUNTS = [1, 5, 10];

const miniToggle = (active: boolean) =>
  "rounded-full border px-3 py-2 text-xs font-semibold transition " +
  (active ? "border-white/40 bg-white/10 text-white" : "border-white/10 text-white/60 hover:border-white/25 hover:text-white");

export function PasswordGenerator({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [options, setOptions] = useState<PasswordOptions>(DEFAULTS);
  const [count, setCount] = useState(5);
  const [round, setRound] = useState(0);

  const result = useMemo(() => {
    void round;
    const list: string[] = [];
    for (let i = 0; i < count; i++) {
      const one = generatePassword(options);
      if (one.error) return { list: [], error: one.error };
      list.push(one.value);
    }
    return { list, error: null as string | null };
  }, [options, count, round]);

  const output = result.list.join("\n");
  const settings = [
    `Length: ${options.length}`,
    `Lowercase: ${options.lower ? "yes" : "no"}`,
    `Uppercase: ${options.upper ? "yes" : "no"}`,
    `Numbers: ${options.digits ? "yes" : "no"}`,
    `Symbols: ${options.symbols ? "yes" : "no"}`,
    `No look-alike characters: ${options.noLookalike ? "yes" : "no"}`,
    `Count: ${count}`,
  ].join("\n");

  const toggleGroup = (key: "lower" | "upper" | "digits" | "symbols") => {
    setOptions((current) => ({ ...current, [key]: !current[key] }));
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <ActionButton onClick={() => setRound((value) => value + 1)}>
          <RefreshCw className="h-3.5 w-3.5" /> Generate new
        </ActionButton>
        <CopyButton text={output} label="Copy passwords" className="ml-auto" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label="Settings">
            <CopyIconButton text={settings} title="Copy settings" />
          </PaneHeader>
          <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-5 md:h-96">
            <div className="mb-5">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Length</span>
                <span className="font-mono text-sm text-white/85">{options.length}</span>
              </div>
              <input
                type="range"
                min={8}
                max={64}
                value={options.length}
                onChange={(event) => setOptions((current) => ({ ...current, length: Number(event.target.value) }))}
                aria-label="Password length"
                className="w-full cursor-pointer"
                style={{ accentColor: accent }}
              />
            </div>

            <div className="mb-5">
              <p className="mb-2 font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Characters</p>
              <div className="flex flex-wrap gap-2">
                {PASSWORD_GROUP_META.map((group) => (
                  <OptionButton key={group.key} active={options[group.key]} accent={accent} onClick={() => toggleGroup(group.key)}>
                    {group.label}
                  </OptionButton>
                ))}
              </div>
            </div>

            <div className="mb-5">
              <button
                type="button"
                onClick={() => setOptions((current) => ({ ...current, noLookalike: !current.noLookalike }))}
                aria-pressed={options.noLookalike}
                className={"rounded-full border px-3 py-2 text-xs font-semibold transition " + (options.noLookalike ? "border-orange-200/50 bg-orange-200/10 text-orange-100" : "border-white/10 text-white/60 hover:border-white/25 hover:text-white")}
              >
                No look-alike characters (0 O l 1 I)
              </button>
            </div>

            <div>
              <p className="mb-2 font-mono text-[10px] uppercase tracking-[.16em] text-white/40">How many</p>
              <div className="flex flex-wrap gap-2">
                {COUNTS.map((value) => (
                  <button key={value} type="button" onClick={() => setCount(value)} aria-pressed={count === value} className={miniToggle(count === value)}>
                    {value}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div>
          <PaneHeader label={`Passwords (${result.list.length})`}>
            <CopyIconButton text={output} title="Copy passwords" />
          </PaneHeader>
          {result.error ? (
            <div role="alert" className="flex h-72 items-start gap-3 rounded-xl border border-rose-400/25 bg-rose-400/[0.06] p-4 text-sm leading-relaxed text-rose-200 md:h-96">
              <span>{result.error}</span>
            </div>
          ) : (
            <OutputPanel>
              {output || <span className="text-white/25">Passwords appear here.</span>}
            </OutputPanel>
          )}
        </div>
      </div>

      <p className={footerClass}>
        {result.list.length} {result.list.length === 1 ? "password" : "passwords"} · Random values from your browser · Never sent or saved
      </p>
    </div>
  );
}
