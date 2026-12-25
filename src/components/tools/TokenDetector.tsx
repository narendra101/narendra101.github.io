import { useMemo, useState } from "react";
import { Sparkles, Trash2 } from "lucide-react";
import { detectToken, type Confidence } from "./tokenDetect";
import { ActionButton, CopyIconButton, PaneHeader, footerClass, textareaClass } from "./ToolControls";

const SAMPLE = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6Ik5hcmVuZHJhIn0.c2lnbmF0dXJl";

const PILL: Record<Confidence, string> = {
  high: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300",
  medium: "border-amber-400/40 bg-amber-400/10 text-amber-300",
  low: "border-white/10 bg-white/5 text-white/45",
};

export function TokenDetector() {
  const [input, setInput] = useState("");
  const findings = useMemo(() => detectToken(input), [input]);
  const summary = useMemo(
    () => findings.map((item) => `${item.name} (${item.confidence}): ${item.note}`).join("\n"),
    [findings],
  );

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <ActionButton onClick={() => setInput(SAMPLE)}>
          <Sparkles className="h-3.5 w-3.5" /> Sample
        </ActionButton>
        <ActionButton onClick={() => setInput("")} disabled={!input}>
          <Trash2 className="h-3.5 w-3.5" /> Clear
        </ActionButton>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label="Value to check">
            <CopyIconButton text={input} title="Copy input" />
          </PaneHeader>
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            spellCheck={false}
            autoComplete="off"
            aria-label="Value to check"
            placeholder="Paste a token, key, hash, ID or other value."
            className={textareaClass}
          />
        </div>

        <div>
          <PaneHeader label={`Findings (${findings.length})`}>
            <CopyIconButton text={summary} title="Copy findings" />
          </PaneHeader>

          <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 md:h-96">
            {!input.trim() ? (
              <p className="font-mono text-xs text-white/25">Possible formats appear here as you type.</p>
            ) : findings.length === 0 ? (
              <p className="font-mono text-xs text-white/35">No known format found. It may be plain text or a custom value.</p>
            ) : (
              <div className="grid gap-3">
                {findings.map((item) => (
                  <div key={item.name} className="rounded-xl border border-white/[.08] bg-white/[0.02] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-white/90">{item.name}</span>
                      <span className={"rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider " + PILL[item.confidence]}>
                        {item.confidence} match
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-white/55">{item.note}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <p className={footerClass}>
        {input.trim().length.toLocaleString()} characters checked · Runs in your browser · Do not paste real secrets on sites you do not trust
      </p>
    </div>
  );
}
