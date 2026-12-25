import { useMemo, useState } from "react";
import { Sparkles, Trash2 } from "lucide-react";
import { hslString, parseColor, rgbString, rgbToHex } from "./color";
import { ActionButton, CopyButton, CopyIconButton, PaneHeader, accentOf, footerClass } from "./ToolControls";

const SAMPLE = "#ffad6c";

export function ColorConverter({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [input, setInput] = useState("#ffad6c");

  const rgb = useMemo(() => parseColor(input), [input]);
  const rows = rgb
    ? [
        { label: "HEX", value: rgbToHex(rgb) },
        { label: "RGB", value: rgbString(rgb) },
        { label: "HSL", value: hslString(rgb) },
      ]
    : [];
  const all = rows.map((row) => `${row.label}: ${row.value}`).join("\n");
  const pickerValue = rgb ? rgbToHex(rgb) : "#ffad6c";

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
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
          <PaneHeader label="Color input">
            <CopyIconButton text={input} title="Copy input" />
          </PaneHeader>
          <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-5 md:h-96">
            <div className="mb-5 flex items-center gap-4">
              <input
                type="color"
                value={pickerValue}
                onChange={(event) => setInput(event.target.value)}
                aria-label="Color picker"
                className="h-14 w-20 cursor-pointer rounded-xl border border-white/10 bg-transparent p-1"
              />
              <div
                className="h-14 flex-1 rounded-xl border border-white/10"
                style={{ backgroundColor: rgb ? pickerValue : "transparent" }}
                aria-hidden="true"
              />
            </div>
            <p className="mb-2 font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Value</p>
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              spellCheck={false}
              aria-label="Color value"
              placeholder="#ffad6c, rgb(255, 173, 108) or hsl(27, 100%, 71%)"
              className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 font-mono text-xs text-white/85 outline-none transition placeholder:text-white/25 focus:border-white/25"
            />
            {input.trim() && !rgb && (
              <p className="mt-3 text-xs text-rose-300">This is not a HEX, RGB or HSL color. Try #ffad6c.</p>
            )}
            <p className="mt-4 text-xs leading-relaxed text-white/40">
              Type a HEX, RGB or HSL value, or use the picker. All values update as you type.
            </p>
          </div>
        </div>

        <div>
          <PaneHeader label="Converted values">
            <CopyIconButton text={all} title="Copy all values" />
          </PaneHeader>
          <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-5 md:h-96">
            {rows.length === 0 ? (
              <p className="font-mono text-xs text-white/25">HEX, RGB and HSL values appear here as you type.</p>
            ) : (
              <div className="grid gap-3">
                {rows.map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-3 rounded-xl border border-white/[.08] bg-white/[0.02] px-4 py-3">
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] uppercase tracking-[.16em] text-white/40">{row.label}</p>
                      <p className="mt-1 break-all font-mono text-sm text-white/85">{row.value}</p>
                    </div>
                    <CopyIconButton text={row.value} title={`Copy ${row.label}`} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <p className={footerClass}>
        {rgb ? `Preview uses ${rgbToHex(rgb)}` : "No valid color yet"} · Runs in your browser
      </p>
    </div>
  );
}
