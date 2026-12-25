import { useEffect, useMemo, useState } from "react";
import { Sparkles, Trash2 } from "lucide-react";
import { hashAll, type HashRow } from "./hash";
import { ActionButton, CopyButton, CopyIconButton, ErrorPanel, PaneHeader, footerClass } from "./ToolControls";

const SAMPLE = "hello world";

export function HashGenerator() {
  const [input, setInput] = useState("");
  const [rows, setRows] = useState<HashRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const bytes = useMemo(() => new TextEncoder().encode(input), [input]);

  useEffect(() => {
    let active = true;
    hashAll(bytes)
      .then((result) => {
        if (!active) return;
        setRows(result);
        setError(null);
      })
      .catch(() => {
        if (!active) return;
        setRows([]);
        setError("Hashing needs a secure page. Open this site with https or on localhost.");
      });
    return () => { active = false; };
  }, [bytes]);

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

      <div>
        <PaneHeader label="Text">
          <CopyIconButton text={input} title="Copy input" />
        </PaneHeader>
        <textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          spellCheck={false}
          aria-label="Text"
          placeholder="Type or paste text to hash."
          className="h-36 w-full resize-y rounded-xl border border-white/10 bg-black/40 p-4 font-mono text-xs leading-relaxed text-white/85 outline-none transition placeholder:text-white/25 focus:border-white/25"
        />
      </div>

      <div className="mt-6">
        <p className="mb-3 font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Hashes</p>
        {error ? (
          <ErrorPanel message={error} />
        ) : (
          <div className="grid gap-3">
            {rows.map((row) => (
              <div key={row.name} className="rounded-xl border border-white/10 bg-black/40 p-4">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="font-mono text-[10px] uppercase tracking-[.16em] text-orange-200/80">{row.name}</span>
                  <CopyButton text={row.hex} label="Copy" />
                </div>
                <p className="break-all font-mono text-xs leading-relaxed text-white/85">{row.hex}</p>
              </div>
            ))}
            {rows.length === 0 && <p className="text-xs text-white/35">The hashes appear here as you type.</p>}
          </div>
        )}
      </div>

      <p className={footerClass}>
        {bytes.length.toLocaleString()} {bytes.length === 1 ? "byte" : "bytes"} in · Runs in your browser
      </p>
    </div>
  );
}
