import { useMemo, useState } from "react";
import type { ChangeEvent } from "react";
import { Download, Sparkles, Trash2, Upload } from "lucide-react";
import { base64ToBytes, bytesToBase64 } from "./encoding";
import { ActionButton, CopyButton, CopyIconButton, ErrorPanel, OptionButton, OutputPanel, PaneHeader, StatusBadge, accentOf, footerClass, textareaClass } from "./ToolControls";

type Mode = "encode" | "decode";

const SAMPLE_TEXT = "Base64 in the browser — no uploads.";
const SAMPLE_BASE64 = "SGVsbG8gZnJvbSBCYXNlNjQh";

interface Base64State {
  output: string;
  error: string | null;
  bytes: Uint8Array | null;
  notice: string | null;
}

export function Base64Tool({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [mode, setMode] = useState<Mode>("encode");
  const [input, setInput] = useState("");
  const [fileBase64, setFileBase64] = useState<string | null>(null);
  const [fileNote, setFileNote] = useState("");

  const result = useMemo<Base64State>(() => {
    if (mode === "encode") {
      if (!input) return { output: "", error: null, bytes: null, notice: null };
      return { output: bytesToBase64(new TextEncoder().encode(input)), error: null, bytes: null, notice: null };
    }
    if (!input.trim()) return { output: "", error: null, bytes: null, notice: null };
    try {
      const bytes = base64ToBytes(input);
      try {
        const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
        return { output: text, error: null, bytes, notice: null };
      } catch {
        return { output: "", error: null, bytes, notice: `This data is not plain text (${bytes.length.toLocaleString()} bytes). Use Download to save it as a file.` };
      }
    } catch (err) {
      return { output: "", error: err instanceof Error ? err.message : "This is not valid Base64 text.", bytes: null, notice: null };
    }
  }, [input, mode]);

  const displayed = mode === "encode" && fileBase64 ? fileBase64 : result.output;

  const switchMode = (next: Mode) => {
    setMode(next);
    setFileBase64(null);
    setFileNote("");
  };

  const clear = () => {
    setInput("");
    setFileBase64(null);
    setFileNote("");
  };

  const pickSample = () => {
    setFileBase64(null);
    setFileNote("");
    setInput(mode === "encode" ? SAMPLE_TEXT : SAMPLE_BASE64);
  };

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      setInput("");
      setMode("encode");
      setFileBase64(bytesToBase64(new Uint8Array(buffer)));
      setFileNote(`${file.name} · ${file.size.toLocaleString()} bytes`);
    } catch {
      setFileBase64(null);
      setFileNote("The file could not be read.");
    }
  };

  const download = () => {
    if (!result.bytes) return;
    const blob = new Blob([new Uint8Array(result.bytes)], { type: "application/octet-stream" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "decoded.bin";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <OptionButton active={mode === "encode"} accent={accent} onClick={() => switchMode("encode")}>Encode</OptionButton>
        <OptionButton active={mode === "decode"} accent={accent} onClick={() => switchMode("decode")}>Decode</OptionButton>
        <span className="mx-1 hidden h-5 w-px bg-white/10 sm:block" />
        {mode === "encode" && (
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/10 px-4 py-2 text-xs font-semibold text-white/70 transition hover:border-white/25 hover:text-white">
            <Upload className="h-3.5 w-3.5" /> Encode file
            <input type="file" className="hidden" onChange={onFile} />
          </label>
        )}
        <ActionButton onClick={pickSample}>
          <Sparkles className="h-3.5 w-3.5" /> Sample
        </ActionButton>
        <ActionButton onClick={clear} disabled={!input && !fileBase64}>
          <Trash2 className="h-3.5 w-3.5" /> Clear
        </ActionButton>
        <CopyButton text={displayed} label="Copy output" className="ml-auto" />
        {mode === "decode" && result.bytes && (
          <ActionButton onClick={download} title="Save the decoded bytes as a file">
            <Download className="h-3.5 w-3.5" /> Download
          </ActionButton>
        )}
      </div>

      {fileNote && <p className="mb-3 font-mono text-[10px] uppercase tracking-[.14em] text-white/40">File: {fileNote}</p>}

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label={mode === "encode" ? "Text input" : "Base64 input"}>
            <CopyIconButton text={input} title="Copy input" />
          </PaneHeader>
          <textarea
            value={input}
            onChange={(event) => { setInput(event.target.value); setFileBase64(null); setFileNote(""); }}
            spellCheck={false}
            aria-label={mode === "encode" ? "Text input" : "Base64 input"}
            placeholder={mode === "encode" ? "Type or paste text to encode." : "Paste Base64 text to decode."}
            className={textareaClass}
          />
        </div>

        <div>
          <PaneHeader label={mode === "encode" ? "Base64 output" : "Text output"}>
            {result.error ? (
              <StatusBadge error>Invalid Base64</StatusBadge>
            ) : displayed ? (
              <StatusBadge>{mode === "encode" ? "Encoded" : "Decoded"}</StatusBadge>
            ) : null}
            <CopyIconButton text={displayed} title="Copy output" />
          </PaneHeader>

          {result.error ? (
            <ErrorPanel message={result.error} />
          ) : result.notice ? (
            <div role="status" className="flex h-72 items-start gap-3 overflow-auto rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm leading-relaxed text-white/70 md:h-96">
              <span>{result.notice}</span>
            </div>
          ) : (
            <OutputPanel>
              {displayed || <span className="text-white/25">The result appears here as you type.</span>}
            </OutputPanel>
          )}
        </div>
      </div>

      <p className={footerClass}>
        {displayed ? `${displayed.length.toLocaleString()} characters out · ` : ""}Runs in your browser · Files never leave your device
      </p>
    </div>
  );
}
