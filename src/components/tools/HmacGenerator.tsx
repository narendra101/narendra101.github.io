import { useEffect, useMemo, useState } from "react";
import { Sparkles, Trash2 } from "lucide-react";
import { computeHmac, type HmacResult } from "./hmac";
import { ActionButton, CopyButton, CopyIconButton, ErrorPanel, OptionButton, OutputPanel, PaneHeader, StatusBadge, accentOf, footerClass, textareaClass } from "./ToolControls";

type Format = "hex" | "base64";

const ALGORITHMS = ["SHA-1", "SHA-256", "SHA-384", "SHA-512"];
const SAMPLE_KEY = "super-secret-key";
const SAMPLE_MESSAGE = "GET\n/v1/orders\n2026-12-24T10:00:00Z";

export function HmacGenerator({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [algorithm, setAlgorithm] = useState("SHA-256");
  const [format, setFormat] = useState<Format>("hex");
  const [key, setKey] = useState("");
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<HmacResult>({ hex: "", base64: "", error: null });

  useEffect(() => {
    let active = true;
    if (!key) {
      setResult({ hex: "", base64: "", error: null });
      return;
    }
    computeHmac(algorithm, key, message).then((value) => {
      if (active) setResult(value);
    });
    return () => { active = false; };
  }, [algorithm, key, message]);

  const output = format === "hex" ? result.hex : result.base64;
  const bytes = useMemo(() => new TextEncoder().encode(message).length, [message]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {ALGORITHMS.map((value) => (
          <OptionButton key={value} active={algorithm === value} accent={accent} onClick={() => setAlgorithm(value)}>
            {value}
          </OptionButton>
        ))}
        <span className="mx-1 hidden h-5 w-px bg-white/10 sm:block" />
        <OptionButton active={format === "hex"} accent={accent} onClick={() => setFormat("hex")}>Hex</OptionButton>
        <OptionButton active={format === "base64"} accent={accent} onClick={() => setFormat("base64")}>Base64</OptionButton>
        <span className="mx-1 hidden h-5 w-px bg-white/10 sm:block" />
        <ActionButton onClick={() => { setKey(SAMPLE_KEY); setMessage(SAMPLE_MESSAGE); }}>
          <Sparkles className="h-3.5 w-3.5" /> Sample
        </ActionButton>
        <ActionButton onClick={() => { setKey(""); setMessage(""); }} disabled={!key && !message}>
          <Trash2 className="h-3.5 w-3.5" /> Clear
        </ActionButton>
        <CopyButton text={output} label="Copy signature" className="ml-auto" />
      </div>

      <div className="mb-4">
        <PaneHeader label="Secret key">
          <CopyIconButton text={key} title="Copy key" />
        </PaneHeader>
        <input
          value={key}
          onChange={(event) => setKey(event.target.value)}
          spellCheck={false}
          autoComplete="off"
          aria-label="Secret key"
          placeholder="Type the shared secret key."
          className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 font-mono text-xs text-white/85 outline-none transition placeholder:text-white/25 focus:border-white/25"
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label="Message">
            <CopyIconButton text={message} title="Copy message" />
          </PaneHeader>
          <textarea
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            spellCheck={false}
            aria-label="Message"
            placeholder="Type or paste the message to sign."
            className={textareaClass}
          />
        </div>

        <div>
          <PaneHeader label={`Signature · ${algorithm} · ${format === "hex" ? "hex" : "Base64"}`}>
            {output ? <StatusBadge>Signed</StatusBadge> : null}
            <CopyIconButton text={output} title="Copy signature" />
          </PaneHeader>
          {result.error ? (
            <ErrorPanel message={result.error} />
          ) : (
            <OutputPanel>
              {output || <span className="text-white/25">Add a secret key to see the signature. It updates as you type.</span>}
            </OutputPanel>
          )}
        </div>
      </div>

      <p className={footerClass}>
        {bytes.toLocaleString()} {bytes === 1 ? "byte" : "bytes"} in the message · Runs in your browser
      </p>
    </div>
  );
}
