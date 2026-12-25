import { useMemo, useState } from "react";
import { Sparkles, Trash2 } from "lucide-react";
import { decodeHtml, escapeHtml } from "./entities";
import { ActionButton, CopyButton, CopyIconButton, OptionButton, OutputPanel, PaneHeader, accentOf, footerClass, textareaClass } from "./ToolControls";

type Mode = "escape" | "decode";

const SAMPLE_TEXT = `<p class="card">Café & "tea" — 5 ≤ 10</p>`;
const SAMPLE_ENCODED = `&lt;p class=&quot;card&quot;&gt;Caf&eacute; &amp; &quot;tea&quot; &#8212; 5 &#8804; 10&lt;/p&gt;`;

export function HtmlEntity({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [mode, setMode] = useState<Mode>("escape");
  const [nonAscii, setNonAscii] = useState(true);
  const [input, setInput] = useState("");

  const output = useMemo(() => (mode === "escape" ? escapeHtml(input, nonAscii) : decodeHtml(input)), [input, mode, nonAscii]);
  const nonAsciiCount = useMemo(() => Array.from(input).filter((ch) => (ch.codePointAt(0) ?? 0) > 0x7f).length, [input]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <OptionButton active={mode === "escape"} accent={accent} onClick={() => setMode("escape")}>Escape</OptionButton>
        <OptionButton active={mode === "decode"} accent={accent} onClick={() => setMode("decode")}>Decode</OptionButton>
        <span className="mx-1 hidden h-5 w-px bg-white/10 sm:block" />
        {mode === "escape" && (
          <button
            type="button"
            onClick={() => setNonAscii((value) => !value)}
            aria-pressed={nonAscii}
            className={"rounded-full border px-3 py-2 text-xs font-semibold transition " + (nonAscii ? "border-orange-200/50 bg-orange-200/10 text-orange-100" : "border-white/10 text-white/60 hover:border-white/25 hover:text-white")}
          >
            Non-ASCII → numeric entities
          </button>
        )}
        <span className="mx-1 hidden h-5 w-px bg-white/10 sm:block" />
        <ActionButton onClick={() => setInput(mode === "escape" ? SAMPLE_TEXT : SAMPLE_ENCODED)}>
          <Sparkles className="h-3.5 w-3.5" /> Sample
        </ActionButton>
        <ActionButton onClick={() => setInput("")} disabled={!input}>
          <Trash2 className="h-3.5 w-3.5" /> Clear
        </ActionButton>
        <CopyButton text={output} label="Copy output" className="ml-auto" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label={mode === "escape" ? "Text input" : "Encoded input"}>
            <CopyIconButton text={input} title="Copy input" />
          </PaneHeader>
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            spellCheck={false}
            aria-label={mode === "escape" ? "Text input" : "Encoded input"}
            placeholder={mode === "escape" ? "Type HTML or text to escape." : "Paste HTML entities to decode, for example &amp;lt;b&amp;gt;"}
            className={textareaClass}
          />
        </div>

        <div>
          <PaneHeader label={mode === "escape" ? "Escaped output" : "Decoded output"}>
            <CopyIconButton text={output} title="Copy output" />
          </PaneHeader>
          <OutputPanel>
            {output || <span className="text-white/25">The result appears here as you type.</span>}
          </OutputPanel>
        </div>
      </div>

      <p className={footerClass}>
        {input.length.toLocaleString()} characters in · {nonAsciiCount.toLocaleString()} non-ASCII · Runs in your browser
      </p>
    </div>
  );
}
