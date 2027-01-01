import { useMemo, useState } from "react";
import { Sparkles, Trash2 } from "lucide-react";
import { describeCron, nextRuns, parseCron } from "./cron";
import { ActionButton, CopyButton, CopyIconButton, ErrorPanel, PaneHeader, footerClass } from "./ToolControls";

const SAMPLE = "0 9 * * 1-5";
const PRESETS = ["*/5 * * * *", "0 9 * * 1-5", "30 2 * * *", "0 0 1 * *", "15 14 * * 0"];

export function CronExplainer() {
  const [input, setInput] = useState("");
  const parsed = useMemo(() => parseCron(input), [input]);

  const description = useMemo(() => {
    if (!parsed.cron) return "";
    return describeCron(parsed.cron, input);
  }, [parsed, input]);

  const runs = useMemo(() => {
    if (!parsed.cron) return [];
    const now = new Date();
    now.setSeconds(0, 0);
    return nextRuns(parsed.cron, now, 5);
  }, [parsed]);

  const summary = description ? [description, "", ...runs.map((date) => `- ${date.toLocaleString()}`)].join("\n") : "";

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <ActionButton onClick={() => setInput(SAMPLE)}>
          <Sparkles className="h-3.5 w-3.5" /> Sample
        </ActionButton>
        <ActionButton onClick={() => setInput("")} disabled={!input}>
          <Trash2 className="h-3.5 w-3.5" /> Clear
        </ActionButton>
        <CopyButton text={summary} label="Copy result" className="ml-auto" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label="Cron expression">
            <CopyIconButton text={input} title="Copy input" />
          </PaneHeader>
          <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-5 md:h-96">
            <p className="mb-2 font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Minute · hour · day · month · weekday</p>
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              spellCheck={false}
              autoComplete="off"
              aria-label="Cron expression"
              placeholder="* * * * *"
              className="mb-4 w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 font-mono text-sm text-white/85 outline-none transition placeholder:text-white/25 focus:border-white/25"
            />
            <p className="mb-2 font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Examples</p>
            <div className="mb-4 flex flex-wrap gap-2">
              {PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setInput(preset)}
                  className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 font-mono text-[11px] text-white/65 transition hover:border-white/25 hover:text-white"
                >
                  {preset}
                </button>
              ))}
            </div>
            <p className="text-xs leading-relaxed text-white/40">
              Fields: minute (0–59), hour (0–23), day of month (1–31), month (1–12 or JAN–DEC), weekday (0–6 or SUN–SAT, 0 is Sunday).
              Use * for any value, lists with commas, ranges with -, and steps with /n.
            </p>
          </div>
        </div>

        <div>
          <PaneHeader label="Plain meaning">
            <CopyIconButton text={summary} title="Copy result" />
          </PaneHeader>
          {parsed.error ? (
            <ErrorPanel message={parsed.error} />
          ) : (
            <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-5 md:h-96">
              {!parsed.cron ? (
                <p className="font-mono text-xs text-white/25">Type a cron expression to see what it means.</p>
              ) : (
                <>
                  <p className="text-base font-semibold leading-relaxed text-white/90">{description}</p>
                  <div className="mt-5">
                    <p className="mb-3 font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Next {runs.length} runs (your local time)</p>
                    {runs.length === 0 ? (
                      <p className="text-xs text-white/45">No upcoming run found in the next 4 years. Check the day and month fields.</p>
                    ) : (
                      <div className="grid gap-2">
                        {runs.map((date, index) => (
                          <div key={index} className="flex items-center gap-3 rounded-xl border border-white/[.08] bg-white/[0.02] px-4 py-2.5 font-mono text-xs text-white/75">
                            <span className="text-white/30">#{index + 1}</span>
                            <span>{date.toLocaleString()}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  {runs.length === 0 && !parsed.error && (
                    <p className="mt-3 text-xs text-white/35">If day and weekday are both set, cron runs when either one matches.</p>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <p className={footerClass}>Five fields only · Runs in your browser · Times use your device time zone</p>
    </div>
  );
}
