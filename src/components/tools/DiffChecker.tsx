import { useMemo, useState } from "react";
import { Sparkles, Trash2 } from "lucide-react";
import { diffLines, unifiedDiff } from "./diff";
import { ActionButton, CopyButton, CopyIconButton, ErrorPanel, PaneHeader, accentOf, footerClass } from "./ToolControls";

const SAMPLE_LEFT = `name: Narendra Anyam
role: Data Engineer
city: Bangalore
skills:
  - Python
  - Spark`;

const SAMPLE_RIGHT = `name: Narendra Anyam
role: AI and Full Stack Developer
city: Bangalore
skills:
  - Python
  - Spark
  - React`;

const cellBase = "flex gap-2 px-3 py-0.5 font-mono text-xs leading-relaxed";

export function DiffChecker({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [left, setLeft] = useState("");
  const [right, setRight] = useState("");

  const diff = useMemo(() => diffLines(left, right), [left, right]);
  const unified = useMemo(() => unifiedDiff(diff.rows), [diff.rows]);
  const hasInput = left.length > 0 || right.length > 0;

  const textareaClass = "h-52 w-full resize-y rounded-xl border border-white/10 bg-black/40 p-4 font-mono text-xs leading-relaxed text-white/85 outline-none transition placeholder:text-white/25 focus:border-white/25";

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <ActionButton onClick={() => { setLeft(SAMPLE_LEFT); setRight(SAMPLE_RIGHT); }}>
          <Sparkles className="h-3.5 w-3.5" /> Sample
        </ActionButton>
        <ActionButton onClick={() => { setLeft(""); setRight(""); }} disabled={!hasInput}>
          <Trash2 className="h-3.5 w-3.5" /> Clear
        </ActionButton>
        <span className="mx-1 hidden h-5 w-px bg-white/10 sm:block" />
        <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-300">+{diff.added} added</span>
        <span className="font-mono text-[10px] uppercase tracking-wider text-rose-300">-{diff.removed} removed</span>
        <CopyButton text={unified} label="Copy diff" className="ml-auto" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label="Original">
            <CopyIconButton text={left} title="Copy original" />
          </PaneHeader>
          <textarea
            value={left}
            onChange={(event) => setLeft(event.target.value)}
            spellCheck={false}
            aria-label="Original text"
            placeholder="Paste the first text here."
            className={textareaClass}
          />
        </div>
        <div>
          <PaneHeader label="Changed">
            <CopyIconButton text={right} title="Copy changed" />
          </PaneHeader>
          <textarea
            value={right}
            onChange={(event) => setRight(event.target.value)}
            spellCheck={false}
            aria-label="Changed text"
            placeholder="Paste the second text here."
            className={textareaClass}
          />
        </div>
      </div>

      <div className="mt-6">
        <PaneHeader label="Side by side" />
        {diff.error ? (
          <ErrorPanel message={diff.error} height="h-40" />
        ) : (
          <div className="max-h-[28rem] overflow-auto rounded-xl border border-white/10 bg-black/40" tabIndex={0}>
            {!hasInput ? (
              <p className="p-4 font-mono text-xs text-white/25">The differences appear here as you type.</p>
            ) : diff.rows.length === 0 ? (
              <p className="p-4 font-mono text-xs text-white/35">Both sides are empty.</p>
            ) : (
              diff.rows.map((row, index) => (
                <div key={index} className="grid grid-cols-2">
                  <div className={cellBase + (row.type === "remove" ? " bg-rose-500/15 text-rose-100" : " text-white/60")}>
                    <span className="w-7 shrink-0 select-none text-right text-white/25">{row.leftNumber ?? ""}</span>
                    <span className="min-w-0 whitespace-pre-wrap break-words">{row.left}</span>
                  </div>
                  <div className={cellBase + " border-l border-white/[.06]" + (row.type === "add" ? " bg-emerald-500/15 text-emerald-100" : " text-white/60")}>
                    <span className="w-7 shrink-0 select-none text-right text-white/25">{row.rightNumber ?? ""}</span>
                    <span className="min-w-0 whitespace-pre-wrap break-words">{row.right}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      <p className={footerClass}>
        {diff.rows.length.toLocaleString()} {diff.rows.length === 1 ? "row" : "rows"} compared · Runs in your browser
      </p>
    </div>
  );
}
