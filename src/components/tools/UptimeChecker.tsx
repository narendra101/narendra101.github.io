import { useEffect, useState } from "react";
import { Play, Sparkles, Square, Trash2 } from "lucide-react";
import { checkUrl, normalizeUrl, uptimePercent } from "./uptime";
import type { CheckResult } from "./uptime";
import { ActionButton, CopyButton, CopyIconButton, OptionButton, PaneHeader, accentOf, footerClass } from "./ToolControls";

interface Monitor {
  url: string;
  history: CheckResult[];
}

const SAMPLE_URLS = "https://example.com\nhttps://www.wikipedia.org";
const INTERVALS = [10, 30, 60];
const MAX_CHECKS = 24;
const MAX_URLS = 20;

export function UptimeChecker({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [urlsText, setUrlsText] = useState(SAMPLE_URLS);
  const [interval, setIntervalSec] = useState(30);
  const [running, setRunning] = useState(false);
  const [activeUrls, setActiveUrls] = useState<string[]>([]);
  const [monitors, setMonitors] = useState<Monitor[]>([]);
  const [lastRun, setLastRun] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!running || activeUrls.length === 0) return;
    let cancelled = false;
    const runOnce = async () => {
      const results = await Promise.all(
        activeUrls.map(async (url) => ({ url, result: await checkUrl(url) })),
      );
      if (cancelled) return;
      setMonitors((old) =>
        old.map((monitor) => {
          const found = results.find((item) => item.url === monitor.url);
          if (!found) return monitor;
          return { ...monitor, history: [...monitor.history, found.result].slice(-MAX_CHECKS) };
        }),
      );
      setLastRun(Date.now());
    };
    void runOnce();
    const id = window.setInterval(() => {
      void runOnce();
    }, interval * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [running, interval, activeUrls]);

  const start = () => {
    setError(null);
    const lines = urlsText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      setError("Add at least one URL, one per line.");
      return;
    }
    if (lines.length > MAX_URLS) {
      setError(`Use up to ${MAX_URLS} URLs at a time.`);
      return;
    }
    const normalized: string[] = [];
    for (const line of lines) {
      const value = normalizeUrl(line);
      if (!value) {
        setError(`"${line}" is not a valid URL. Use a full address like https://example.com.`);
        return;
      }
      if (!normalized.includes(value)) normalized.push(value);
    }
    setMonitors(normalized.map((url) => ({ url, history: [] })));
    setActiveUrls(normalized);
    setLastRun(null);
    setRunning(true);
  };

  const stop = () => setRunning(false);

  const reset = () => {
    setRunning(false);
    setMonitors([]);
    setActiveUrls([]);
    setLastRun(null);
    setError(null);
  };

  const summary = monitors
    .map((monitor) => {
      const latest = monitor.history[monitor.history.length - 1];
      const uptime = uptimePercent(monitor.history);
      if (!latest) return `${monitor.url}: no checks yet`;
      return `${monitor.url}: ${latest.ok ? "up" : "down"} · ${latest.ms} ms · ${uptime}% up over ${monitor.history.length} check${monitor.history.length === 1 ? "" : "s"}`;
    })
    .join("\n");

  const settings = [
    `URLs:\n${urlsText}`,
    `Interval: every ${interval} seconds`,
    `Timeout: 8 seconds per check`,
  ].join("\n");

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {running ? (
          <ActionButton onClick={stop} title="Stop checking">
            <Square className="h-3.5 w-3.5" /> Stop
          </ActionButton>
        ) : (
          <ActionButton onClick={start} title="Start checking">
            <Play className="h-3.5 w-3.5" /> Start checking
          </ActionButton>
        )}
        <ActionButton
          onClick={() => {
            setUrlsText(SAMPLE_URLS);
            setError(null);
          }}
          disabled={running}
          title="Reset the URL list"
        >
          <Sparkles className="h-3.5 w-3.5" /> Sample URLs
        </ActionButton>
        <ActionButton onClick={reset} disabled={!running && monitors.length === 0} title="Clear all results">
          <Trash2 className="h-3.5 w-3.5" /> Clear results
        </ActionButton>
        <CopyButton text={summary} label="Copy summary" className="ml-auto" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label="URLs and schedule">
            <CopyIconButton text={settings} title="Copy settings" />
          </PaneHeader>
          <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-5 md:h-96">
            <label className="block">
              <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[.16em] text-white/40">
                URLs (one per line, up to {MAX_URLS})
              </span>
              <textarea
                value={urlsText}
                onChange={(event) => setUrlsText(event.target.value)}
                disabled={running}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                aria-label="URLs to check"
                placeholder={"https://example.com\nhttps://www.wikipedia.org"}
                className="h-28 w-full resize-y rounded-lg border border-white/10 bg-black/40 p-3 font-mono text-xs leading-relaxed text-white/85 outline-none transition placeholder:text-white/25 focus:border-white/25 disabled:cursor-not-allowed disabled:opacity-50"
              />
            </label>
            <p className="mt-4 mb-2 font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Check again every</p>
            <div className="mb-4 flex flex-wrap gap-2">
              {INTERVALS.map((value) => (
                <OptionButton key={value} active={interval === value} accent={accent} onClick={() => setIntervalSec(value)}>
                  {value} seconds
                </OptionButton>
              ))}
            </div>
            {error && <p className="mb-3 text-xs leading-relaxed text-rose-300">{error}</p>}
            <p className="text-xs leading-relaxed text-white/40">
              Checks run from your browser while this page stays open. If you close the page or change to a
              background tab, checks can slow down or stop.
            </p>
            <p className="mt-3 text-xs leading-relaxed text-white/40">
              Browsers cannot read the status code of a site that blocks cross-site requests (CORS). For those
              sites the tool shows “Up · no status (CORS)” when the site answers and “Down” when it does not.
            </p>
            <p className="mt-3 font-mono text-[10px] uppercase tracking-[.14em] text-white/35">
              {running ? `Monitoring every ${interval} seconds` : "Not running"}
              {lastRun ? ` · last check ${new Date(lastRun).toLocaleTimeString()}` : ""}
            </p>
          </div>
        </div>

        <div>
          <PaneHeader label={running ? "Checks (live)" : "Checks"}>
            <CopyIconButton text={summary} title="Copy summary" />
          </PaneHeader>
          <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 md:h-96">
            {monitors.length === 0 ? (
              <div className="flex h-full items-center justify-center">
                <p className="font-mono text-xs leading-relaxed text-white/35">
                  Press “Start checking” to test each URL now and again on your schedule.
                </p>
              </div>
            ) : (
              <div className="grid gap-3">
                {monitors.map((monitor) => {
                  const latest = monitor.history[monitor.history.length - 1];
                  const uptime = uptimePercent(monitor.history);
                  return (
                    <div key={monitor.url} className="rounded-xl border border-white/[.08] bg-white/[0.02] p-3">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <p className="min-w-0 flex-1 truncate font-mono text-xs text-white/85">{monitor.url}</p>
                        <span
                          className={
                            "inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider " +
                            (!latest ? "text-white/40" : latest.ok ? "text-emerald-300" : "text-rose-300")
                          }
                        >
                          <span className={"h-2 w-2 rounded-full " + (!latest ? "bg-white/25" : latest.ok ? "bg-emerald-400" : "bg-rose-400")} />
                          {!latest
                            ? running
                              ? "Checking…"
                              : "Waiting"
                            : latest.ok
                              ? latest.status !== null
                                ? `Up · HTTP ${latest.status}`
                                : "Up · no status (CORS)"
                              : "Down"}
                        </span>
                      </div>
                      {latest && (
                        <p className="mb-2 font-mono text-[10px] text-white/45">
                          {latest.ms} ms · {uptime}% up · {monitor.history.length} check{monitor.history.length === 1 ? "" : "s"}
                        </p>
                      )}
                      {latest && !latest.ok && latest.error && (
                        <p className="mb-2 text-xs leading-relaxed text-rose-200/80">{latest.error}</p>
                      )}
                      <div className="flex flex-wrap gap-1" aria-label="Recent checks">
                        {monitor.history.map((item, index) => (
                          <span
                            key={index}
                            title={`${item.ok ? "Up" : "Down"} · ${item.ms} ms`}
                            className={"h-3 w-3 rounded-sm " + (item.ok ? "bg-emerald-400/80" : "bg-rose-400/80")}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <p className={footerClass}>Runs while this page stays open · Sites that block CORS show online or offline only</p>
    </div>
  );
}
