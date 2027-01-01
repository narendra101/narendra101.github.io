import { useState } from "react";
import { ExternalLink, Globe, Image as ImageIcon, RefreshCw } from "lucide-react";
import { ActionButton, CopyIconButton, ErrorPanel, OptionButton, PaneHeader, accentOf, footerClass } from "./ToolControls";

type View = "screenshot" | "frame";

function normalize(raw: string): { url: string; error: string | null } {
  const text = raw.trim();
  if (!text) return { url: "", error: null };
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { url: "", error: "Use an http:// or https:// address." };
    }
    if (!parsed.hostname.includes(".") && parsed.hostname !== "localhost") {
      return { url: "", error: "Use a full address, like https://example.com." };
    }
    return { url: parsed.href, error: null };
  } catch {
    return { url: "", error: "This is not a valid URL." };
  }
}

export function UrlRender({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [input, setInput] = useState("");
  const [view, setView] = useState<View>("screenshot");
  const [target, setTarget] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [shotError, setShotError] = useState(false);
  const [shotLoaded, setShotLoaded] = useState(false);
  const [shotKey, setShotKey] = useState(0);

  const load = () => {
    const result = normalize(input);
    if (result.error) {
      setError(result.error);
      return;
    }
    if (!result.url) {
      setError("Enter a URL first.");
      return;
    }
    setError(null);
    setShotError(false);
    setShotLoaded(false);
    setShotKey((value) => value + 1);
    setTarget(result.url);
  };

  const useSample = () => {
    setInput("https://example.com");
    setError(null);
    setShotError(false);
    setShotLoaded(false);
    setTarget("https://example.com/");
    setShotKey((value) => value + 1);
  };

  const clear = () => {
    setInput("");
    setTarget("");
    setError(null);
    setShotError(false);
    setShotLoaded(false);
  };

  const changeView = (next: View) => {
    setView(next);
    setShotError(false);
    setShotLoaded(false);
    if (next === "screenshot") setShotKey((value) => value + 1);
  };

  const screenshotSrc = target
    ? `https://s.wordpress.com/mshots/v1/${encodeURIComponent(target)}?w=1280&h=800`
    : "";

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <ActionButton onClick={load} title="Load the URL">
          <RefreshCw className="h-3.5 w-3.5" /> Load
        </ActionButton>
        <ActionButton onClick={useSample}>
          <Globe className="h-3.5 w-3.5" /> Sample
        </ActionButton>
        <ActionButton onClick={clear} disabled={!input && !target && !error}>
          Clear
        </ActionButton>
        <a
          href={target || undefined}
          target="_blank"
          rel="noreferrer"
          aria-disabled={!target}
          className={
            "ml-auto inline-flex items-center gap-1.5 rounded-full border border-white/10 px-4 py-2 text-xs font-semibold transition " +
            (target ? "text-white/70 hover:border-white/25 hover:text-white" : "pointer-events-none text-white/30")
          }
        >
          <ExternalLink className="h-3.5 w-3.5" /> Open in new tab
        </a>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label="URL and view">
            <CopyIconButton text={target || input} title="Copy URL" />
          </PaneHeader>
          <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-5 md:h-96">
            <label className="block">
              <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Page URL</span>
              <input
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    load();
                  }
                }}
                spellCheck={false}
                autoComplete="off"
                aria-label="Page URL"
                placeholder="https://example.com"
                className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 font-mono text-xs text-white/85 outline-none transition placeholder:text-white/25 focus:border-white/25"
              />
            </label>
            {error && <p className="mt-2 text-xs text-rose-300">{error}</p>}

            <p className="mt-5 mb-2 font-mono text-[10px] uppercase tracking-[.16em] text-white/40">View</p>
            <div className="mb-4 flex flex-wrap gap-2">
              <OptionButton active={view === "screenshot"} accent={accent} onClick={() => changeView("screenshot")}>
                Screenshot
              </OptionButton>
              <OptionButton active={view === "frame"} accent={accent} onClick={() => changeView("frame")}>
                Frame preview
              </OptionButton>
            </div>

            {target && (
              <p className="mb-4 break-all font-mono text-[11px] text-white/55">{target}</p>
            )}

            <p className="text-xs leading-relaxed text-white/40">
              A browser cannot take a screenshot of another site on its own. The Screenshot view asks the free
              WordPress mShots service for a picture of the page. New pages can take a moment.
            </p>
            <p className="mt-3 text-xs leading-relaxed text-white/40">
              The Frame preview loads the page inside this page. Some sites block this with X-Frame-Options or a
              content security policy. If the frame stays empty, use “Open in new tab”.
            </p>
          </div>
        </div>

        <div>
          <PaneHeader label="Preview">
            <CopyIconButton text={target} title="Copy URL" />
          </PaneHeader>
          <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 md:h-96">
            {!target ? (
              <div className="flex h-full items-center justify-center">
                <p className="font-mono text-xs leading-relaxed text-white/35">
                  Enter a URL and press Load, or press “Sample” to preview example.com.
                </p>
              </div>
            ) : view === "screenshot" ? (
              <>
                {shotError ? (
                  <ErrorPanel
                    message="The screenshot service could not get this page. Try again in a moment, use the Frame preview, or open the URL in a new tab."
                    height="h-full"
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-3">
                    {!shotLoaded && (
                      <p className="font-mono text-[10px] uppercase tracking-[.14em] text-white/40">Loading screenshot…</p>
                    )}
                    <img
                      key={shotKey}
                      src={screenshotSrc}
                      alt={`Screenshot of ${target}`}
                      onLoad={() => setShotLoaded(true)}
                      onError={() => setShotError(true)}
                      className="max-h-full max-w-full rounded-lg border border-white/10 bg-white object-contain"
                    />
                  </div>
                )}
                <p className="mt-3 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[.14em] text-white/35">
                  <ImageIcon className="h-3 w-3" /> Screenshot by WordPress mShots (third-party service)
                </p>
              </>
            ) : (
              <>
                <iframe
                  key={`${target}-${shotKey}`}
                  src={target}
                  title={`Frame preview of ${target}`}
                  sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                  referrerPolicy="no-referrer"
                  className="h-full min-h-60 w-full rounded-lg border border-white/10 bg-white"
                />
                <p className="mt-3 text-xs leading-relaxed text-white/40">
                  If this area is empty or shows an error, the site does not allow frames. Open it in a new tab instead.
                </p>
              </>
            )}
          </div>
        </div>
      </div>

      <p className={footerClass}>Needs internet · Screenshot view uses the free WordPress mShots service</p>
    </div>
  );
}
