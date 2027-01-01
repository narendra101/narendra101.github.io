import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Sparkles, Trash2 } from "lucide-react";
import { ActionButton, CopyButton, CopyIconButton, OutputPanel, PaneHeader, StatusBadge, accentOf, footerClass, textareaClass } from "./ToolControls";

interface MatchInfo {
  index: number;
  text: string;
  groups: string[];
}

const SAMPLE_PATTERN = "\\b(\\w+)@(\\w+\\.\\w+)\\b";
const SAMPLE_TEXT = "Write to narendra@example.com or support@tools.dev for help.";
const FLAG_OPTIONS = ["i", "m", "s", "u"] as const;

function findMatches(pattern: string, flags: string, text: string): { matches: MatchInfo[]; error: string | null } {
  if (!pattern) return { matches: [], error: null };
  let regex: RegExp;
  try {
    regex = new RegExp(pattern, flags);
  } catch (err) {
    return { matches: [], error: err instanceof Error ? err.message : "This pattern is not valid." };
  }
  const matches: MatchInfo[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    matches.push({ index: match.index, text: match[0], groups: match.slice(1).map((group) => group ?? "") });
    if (match[0] === "") regex.lastIndex++;
    if (matches.length >= 500 || regex.lastIndex > text.length) break;
  }
  return { matches, error: null };
}

function highlight(text: string, matches: MatchInfo[]): ReactNode[] {
  const nodes: ReactNode[] = [];
  let last = 0;
  matches.forEach((match, index) => {
    if (match.text === "") return;
    if (match.index > last) nodes.push(text.slice(last, match.index));
    nodes.push(<mark key={index} className="rounded bg-orange-300/30 px-0.5 text-orange-100">{match.text}</mark>);
    last = match.index + match.text.length;
  });
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

export function RegexTester({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [pattern, setPattern] = useState("");
  const [flags, setFlags] = useState<string[]>(["g"]);
  const [text, setText] = useState("");

  const result = useMemo(() => findMatches(pattern, flags.join(""), text), [pattern, flags, text]);
  const listText = useMemo(
    () => result.matches.map((match) => `${match.index}\t${match.text}${match.groups.length ? `\t${match.groups.join("\t")}` : ""}`).join("\n"),
    [result.matches],
  );

  const toggleFlag = (flag: string) => {
    setFlags((current) => (current.includes(flag) ? current.filter((item) => item !== flag) : [...current, flag]));
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <ActionButton onClick={() => { setPattern(SAMPLE_PATTERN); setText(SAMPLE_TEXT); setFlags(["g"]); }}>
          <Sparkles className="h-3.5 w-3.5" /> Sample
        </ActionButton>
        <ActionButton onClick={() => { setPattern(""); setText(""); setFlags(["g"]); }} disabled={!pattern && !text}>
          <Trash2 className="h-3.5 w-3.5" /> Clear
        </ActionButton>
        <CopyButton text={listText} label="Copy matches" className="ml-auto" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label="Pattern">
            <CopyIconButton text={pattern} title="Copy pattern" />
          </PaneHeader>
          <div className="mb-3 flex items-center gap-2">
            <span className="font-mono text-sm text-white/30">/</span>
            <input
              value={pattern}
              onChange={(event) => setPattern(event.target.value)}
              spellCheck={false}
              aria-label="Pattern"
              placeholder="Type a regular expression"
              className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 font-mono text-xs text-white/85 outline-none transition placeholder:text-white/25 focus:border-white/25"
            />
            <span className="font-mono text-sm text-white/30">/{flags.join("")}</span>
          </div>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {FLAG_OPTIONS.map((flag) => (
              <button
                key={flag}
                type="button"
                onClick={() => toggleFlag(flag)}
                aria-pressed={flags.includes(flag)}
                className={"rounded-lg border px-2.5 py-1 font-mono text-[11px] transition " + (flags.includes(flag) ? "border-orange-200/50 bg-orange-200/10 text-orange-100" : "border-white/10 text-white/45 hover:border-white/25 hover:text-white")}
              >
                {flag}
              </button>
            ))}
            <span className="font-mono text-[10px] uppercase tracking-wider text-white/30">g is always on</span>
          </div>

          <PaneHeader label="Test text">
            <CopyIconButton text={text} title="Copy test text" />
          </PaneHeader>
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            spellCheck={false}
            aria-label="Test text"
            placeholder="Paste the text to test here."
            className={textareaClass + " !h-56 md:!h-64"}
          />
        </div>

        <div>
          <PaneHeader label={`Matches (${result.matches.length})`}>
            {result.error ? (
              <StatusBadge error>Invalid pattern</StatusBadge>
            ) : result.matches.length > 0 ? (
              <StatusBadge>Matched</StatusBadge>
            ) : null}
          </PaneHeader>

          {result.error ? (
            <div role="alert" className="mb-3 flex items-start gap-3 rounded-xl border border-rose-400/25 bg-rose-400/[0.06] p-4 text-sm leading-relaxed text-rose-200">
              <span className="break-words">{result.error}</span>
            </div>
          ) : null}

          <OutputPanel height="h-40 md:h-44">
            {text ? (result.matches.length ? highlight(text, result.matches) : <span className="text-white/35">No matches.</span>) : <span className="text-white/25">Matches light up here as you type.</span>}
          </OutputPanel>

          {result.matches.length > 0 && (
            <div className="mt-3 max-h-64 overflow-auto rounded-xl border border-white/10 bg-black/30">
              {result.matches.map((match, index) => (
                <div key={index} className="border-b border-white/[.06] px-4 py-2.5 last:border-b-0">
                  <div className="flex flex-wrap items-baseline gap-2 font-mono text-[11px]">
                    <span className="text-white/30">#{index + 1}</span>
                    <span className="text-white/35">at {match.index}</span>
                    <span className="break-all text-orange-100">{match.text === "" ? "(empty match)" : match.text}</span>
                  </div>
                  {match.groups.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-2 font-mono text-[10px] text-white/45">
                      {match.groups.map((group, groupIndex) => (
                        <span key={groupIndex} className="rounded bg-white/[.06] px-1.5 py-0.5">${groupIndex + 1}: {group === "" ? "(empty)" : group}</span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <p className={footerClass}>
        {text.length.toLocaleString()} characters tested · Runs in your browser
      </p>
    </div>
  );
}
