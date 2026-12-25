import { useMemo, useState } from "react";
import { CopyButton, CopyIconButton, OptionButton, OutputPanel, PaneHeader, accentOf, footerClass } from "./ToolControls";
import { parseColor } from "./color";

type Mode = "gradient" | "shadow";
type GradientType = "linear" | "radial";

function rgba(hex: string, opacity: number): string {
  const rgb = parseColor(hex) ?? { r: 0, g: 0, b: 0 };
  const alpha = Math.round(Math.max(0, Math.min(100, opacity))) / 100;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

function SliderRow({ label, value, min, max, unit, accent, onChange }: { label: string; value: number; min: number; max: number; unit: string; accent: string; onChange: (value: number) => void }) {
  return (
    <div className="mb-4">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="font-mono text-[10px] uppercase tracking-[.16em] text-white/40">{label}</span>
        <span className="font-mono text-xs text-white/80">{value}{unit}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-label={label}
        className="w-full cursor-pointer"
        style={{ accentColor: accent }}
      />
    </div>
  );
}

export function CssBuilder({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [mode, setMode] = useState<Mode>("gradient");

  const [gradientType, setGradientType] = useState<GradientType>("linear");
  const [angle, setAngle] = useState(135);
  const [colorOne, setColorOne] = useState("#ffad6c");
  const [colorTwo, setColorTwo] = useState("#f97316");

  const [offsetX, setOffsetX] = useState(4);
  const [offsetY, setOffsetY] = useState(12);
  const [blur, setBlur] = useState(24);
  const [spread, setSpread] = useState(0);
  const [shadowColor, setShadowColor] = useState("#000000");
  const [opacity, setOpacity] = useState(35);
  const [inset, setInset] = useState(false);

  const gradientValue = gradientType === "linear"
    ? `linear-gradient(${angle}deg, ${colorOne} 0%, ${colorTwo} 100%)`
    : `radial-gradient(circle at center, ${colorOne} 0%, ${colorTwo} 100%)`;

  const shadowValue = `${inset ? "inset " : ""}${offsetX}px ${offsetY}px ${blur}px ${spread}px ${rgba(shadowColor, opacity)}`;

  const css = useMemo(
    () => (mode === "gradient" ? `background: ${gradientValue};` : `box-shadow: ${shadowValue};`),
    [mode, gradientValue, shadowValue],
  );

  const settings = mode === "gradient"
    ? `Type: ${gradientType}\nAngle: ${angle}deg\nColor 1: ${colorOne}\nColor 2: ${colorTwo}`
    : `Offset: ${offsetX}px ${offsetY}px\nBlur: ${blur}px\nSpread: ${spread}px\nColor: ${shadowColor}\nOpacity: ${opacity}%\nInset: ${inset ? "yes" : "no"}`;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <OptionButton active={mode === "gradient"} accent={accent} onClick={() => setMode("gradient")}>Gradient</OptionButton>
        <OptionButton active={mode === "shadow"} accent={accent} onClick={() => setMode("shadow")}>Shadow</OptionButton>
        <CopyButton text={css} label="Copy CSS" className="ml-auto" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label="Settings">
            <CopyIconButton text={settings} title="Copy settings" />
          </PaneHeader>
          <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-5 md:h-96">
            {mode === "gradient" ? (
              <>
                <div className="mb-4 flex flex-wrap gap-2">
                  {(["linear", "radial"] as GradientType[]).map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setGradientType(value)}
                      aria-pressed={gradientType === value}
                      className={"rounded-full border px-3 py-2 text-xs font-semibold transition " + (gradientType === value ? "border-white/40 bg-white/10 text-white" : "border-white/10 text-white/60 hover:border-white/25 hover:text-white")}
                    >
                      {value === "linear" ? "Linear" : "Radial"}
                    </button>
                  ))}
                </div>
                {gradientType === "linear" && (
                  <SliderRow label="Angle" value={angle} min={0} max={360} unit="deg" accent={accent} onChange={setAngle} />
                )}
                <div className="mb-2 grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Start color</span>
                    <span className="flex items-center gap-2">
                      <input type="color" value={colorOne} onChange={(event) => setColorOne(event.target.value)} aria-label="Start color" className="h-10 w-12 cursor-pointer rounded-lg border border-white/10 bg-transparent p-1" />
                      <span className="font-mono text-xs text-white/75">{colorOne}</span>
                    </span>
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[.16em] text-white/40">End color</span>
                    <span className="flex items-center gap-2">
                      <input type="color" value={colorTwo} onChange={(event) => setColorTwo(event.target.value)} aria-label="End color" className="h-10 w-12 cursor-pointer rounded-lg border border-white/10 bg-transparent p-1" />
                      <span className="font-mono text-xs text-white/75">{colorTwo}</span>
                    </span>
                  </label>
                </div>
              </>
            ) : (
              <>
                <SliderRow label="Offset X" value={offsetX} min={-50} max={50} unit="px" accent={accent} onChange={setOffsetX} />
                <SliderRow label="Offset Y" value={offsetY} min={-50} max={50} unit="px" accent={accent} onChange={setOffsetY} />
                <SliderRow label="Blur" value={blur} min={0} max={100} unit="px" accent={accent} onChange={setBlur} />
                <SliderRow label="Spread" value={spread} min={-50} max={50} unit="px" accent={accent} onChange={setSpread} />
                <SliderRow label="Opacity" value={opacity} min={0} max={100} unit="%" accent={accent} onChange={setOpacity} />
                <div className="mb-4 flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Color</span>
                    <input type="color" value={shadowColor} onChange={(event) => setShadowColor(event.target.value)} aria-label="Shadow color" className="h-10 w-12 cursor-pointer rounded-lg border border-white/10 bg-transparent p-1" />
                    <span className="font-mono text-xs text-white/75">{shadowColor}</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setInset((value) => !value)}
                    aria-pressed={inset}
                    className={"rounded-full border px-3 py-2 text-xs font-semibold transition " + (inset ? "border-white/40 bg-white/10 text-white" : "border-white/10 text-white/60 hover:border-white/25 hover:text-white")}
                  >
                    Inset
                  </button>
                </div>
              </>
            )}
            <p className="text-xs leading-relaxed text-white/40">
              {mode === "gradient" ? "The preview uses this gradient as its background." : "The preview card uses this shadow."}
            </p>
          </div>
        </div>

        <div>
          <PaneHeader label="Preview and CSS">
            <CopyIconButton text={css} title="Copy CSS" />
          </PaneHeader>
          <div className="mb-3 flex h-40 items-center justify-center rounded-xl border border-white/10 bg-black/40 p-5 md:h-48">
            {mode === "gradient" ? (
              <div className="h-full w-full rounded-lg" style={{ background: gradientValue }} aria-hidden="true" />
            ) : (
              <div className="h-24 w-36 rounded-xl border border-white/10 bg-[#1a1e22]" style={{ boxShadow: shadowValue }} aria-hidden="true" />
            )}
          </div>
          <OutputPanel height="h-24 md:h-32">{css}</OutputPanel>
        </div>
      </div>

      <p className={footerClass}>Copy the CSS line and paste it into your stylesheet · Runs in your browser</p>
    </div>
  );
}
