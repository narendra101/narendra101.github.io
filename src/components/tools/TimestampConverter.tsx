import { useMemo, useState } from "react";
import { Clock, Sparkles, Trash2 } from "lucide-react";
import { convertTime } from "./timestamp";
import { ActionButton, CopyButton, CopyIconButton, ErrorPanel, PaneHeader, footerClass } from "./ToolControls";

const SAMPLE = "1700000000";

export function TimestampConverter() {
  const [input, setInput] = useState("");
  const result = useMemo(() => convertTime(input), [input]);
  const rows = result.error
    ? []
    : [
        { label: "Unix seconds", value: result.seconds },
        { label: "Unix milliseconds", value: result.millis },
        { label: "UTC", value: result.utc },
        { label: "Local time", value: result.local },
        { label: "ISO 8601", value: result.iso },
        { label: "Relative to now", value: result.relative },
      ].filter((row) => row.value !== "");
  const all = rows.map((row) => `${row.label}: ${row.value}`).join("\n");

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <ActionButton onClick={() => setInput(String(Math.floor(Date.now() / 1000)))}>
          <Clock className="h-3.5 w-3.5" /> Use now
        </ActionButton>
        <ActionButton onClick={() => setInput(SAMPLE)}>
          <Sparkles className="h-3.5 w-3.5" /> Sample
        </ActionButton>
        <ActionButton onClick={() => setInput("")} disabled={!input}>
          <Trash2 className="h-3.5 w-3.5" /> Clear
        </ActionButton>
        <CopyButton text={all} label="Copy all" className="ml-auto" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label="Unix time or date">
            <CopyIconButton text={input} title="Copy input" />
          </PaneHeader>
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            spellCheck={false}
            aria-label="Unix time or date"
            placeholder="1700000000, 1700000000000, 2026-12-24 or 2026-12-24T10:00:00Z"
            className="h-72 w-full resize-y rounded-xl border border-white/10 bg-black/40 p-4 font-mono text-xs leading-relaxed text-white/85 outline-none transition placeholder:text-white/25 focus:border-white/25 md:h-96"
          />
          <p className="mt-3 font-mono text-[10px] uppercase tracking-[.14em] text-white/35">
            Numbers below 100 billion are read as seconds. Larger numbers are read as milliseconds.
          </p>
        </div>

        <div>
          <PaneHeader label="Converted time">
            <CopyIconButton text={all} title="Copy all values" />
          </PaneHeader>
          {result.error ? (
            <ErrorPanel message={result.error} />
          ) : (
            <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 md:h-96">
              {rows.length === 0 ? (
                <p className="font-mono text-xs text-white/25">The time in several formats appears here as you type.</p>
              ) : (
                <div className="grid gap-2">
                  {rows.map((row) => (
                    <div key={row.label} className="flex items-center justify-between gap-3 rounded-xl border border-white/[.08] bg-white/[0.02] px-4 py-3">
                      <div className="min-w-0">
                        <p className="font-mono text-[10px] uppercase tracking-[.16em] text-white/40">{row.label}</p>
                        <p className="mt-1 break-all font-mono text-xs text-white/85">{row.value}</p>
                      </div>
                      <CopyIconButton text={row.value} title={`Copy ${row.label}`} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <p className={footerClass}>Runs in your browser · Uses your device clock and time zone</p>
    </div>
  );
}
