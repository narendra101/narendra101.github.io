import { useEffect, useState } from "react";
import QRCode from "qrcode";
import type { QRCodeErrorCorrectionLevel } from "qrcode";
import { Download, Sparkles, Trash2 } from "lucide-react";
import { ActionButton, CopyIconButton, ErrorPanel, OptionButton, PaneHeader, accentOf, footerClass, textareaClass } from "./ToolControls";

const LEVELS: QRCodeErrorCorrectionLevel[] = ["L", "M", "Q", "H"];
const SIZES = [256, 512];
const SAMPLE = "https://narendra101.github.io/tools";

const dark = "#0b0d0f";
const light = "#ffffff";

export function QrGenerator({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [input, setInput] = useState("");
  const [level, setLevel] = useState<QRCodeErrorCorrectionLevel>("M");
  const [size, setSize] = useState(256);
  const [pngUrl, setPngUrl] = useState("");
  const [svg, setSvg] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const text = input.trim();
    if (!text) {
      setPngUrl("");
      setSvg("");
      setError(null);
      setBusy(false);
      return;
    }
    setBusy(true);
    Promise.all([
      QRCode.toDataURL(text, { errorCorrectionLevel: level, width: size, margin: 2, color: { dark, light } }),
      QRCode.toString(text, { type: "svg", errorCorrectionLevel: level, margin: 2, color: { dark, light } }),
    ])
      .then(([png, svgText]) => {
        if (!active) return;
        setPngUrl(png);
        setSvg(svgText);
        setError(null);
      })
      .catch(() => {
        if (!active) return;
        setPngUrl("");
        setSvg("");
        setError("This text is too long for a QR code. Use fewer characters or a lower error correction level.");
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => { active = false; };
  }, [input, level, size]);

  const downloadPng = () => {
    if (!pngUrl) return;
    const link = document.createElement("a");
    link.href = pngUrl;
    link.download = "qr-code.png";
    link.click();
  };

  const downloadSvg = () => {
    if (!svg) return;
    const blob = new Blob([svg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "qr-code.svg";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {LEVELS.map((value) => (
          <OptionButton key={value} active={level === value} accent={accent} onClick={() => setLevel(value)}>
            {value}
          </OptionButton>
        ))}
        <span className="mx-1 hidden h-5 w-px bg-white/10 sm:block" />
        {SIZES.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setSize(value)}
            aria-pressed={size === value}
            className={"rounded-full border px-3 py-2 text-xs font-semibold transition " + (size === value ? "border-white/40 bg-white/10 text-white" : "border-white/10 text-white/60 hover:border-white/25 hover:text-white")}
          >
            {value}px
          </button>
        ))}
        <span className="mx-1 hidden h-5 w-px bg-white/10 sm:block" />
        <ActionButton onClick={() => setInput(SAMPLE)}>
          <Sparkles className="h-3.5 w-3.5" /> Sample
        </ActionButton>
        <ActionButton onClick={() => setInput("")} disabled={!input}>
          <Trash2 className="h-3.5 w-3.5" /> Clear
        </ActionButton>
        <ActionButton onClick={downloadPng} disabled={!pngUrl} className="ml-auto" title="Download PNG">
          <Download className="h-3.5 w-3.5" /> PNG
        </ActionButton>
        <ActionButton onClick={downloadSvg} disabled={!svg} title="Download SVG">
          <Download className="h-3.5 w-3.5" /> SVG
        </ActionButton>
      </div>

      <p className="mb-4 font-mono text-[10px] uppercase tracking-[.14em] text-white/35">
        Error correction: L low · M medium · Q high · H highest. Higher levels fit less text.
      </p>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label="Text or URL">
            <CopyIconButton text={input} title="Copy input" />
          </PaneHeader>
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            spellCheck={false}
            aria-label="Text or URL"
            placeholder="Type text or a URL to turn into a QR code."
            className={textareaClass}
          />
        </div>

        <div>
          <PaneHeader label="QR code">
            <CopyIconButton text={svg} title="Copy SVG" />
          </PaneHeader>
          {error ? (
            <ErrorPanel message={error} />
          ) : (
            <div className={`flex h-72 items-center justify-center overflow-hidden rounded-xl border border-white/10 p-4 md:h-96 ${pngUrl ? "bg-white" : "bg-black/40"}`}>
              {pngUrl ? (
                <img src={pngUrl} alt="QR code" className={`h-full w-full object-contain transition ${busy ? "opacity-50" : ""}`} />
              ) : (
                <p className="font-mono text-xs text-white/25">The QR code appears here as you type.</p>
              )}
            </div>
          )}
        </div>
      </div>

      <p className={footerClass}>
        {input.trim().length.toLocaleString()} characters in · Runs in your browser · Copy SVG puts the markup on your clipboard
      </p>
    </div>
  );
}
