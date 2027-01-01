import { useState } from "react";
import { Search, Sparkles, Trash2 } from "lucide-react";
import { DNS_TYPES, runLookup } from "./netLookup";
import type { DnsType, LookupMode, LookupOutcome } from "./netLookup";
import { ActionButton, CopyButton, CopyIconButton, ErrorPanel, OptionButton, OutputPanel, PaneHeader, accentOf, footerClass } from "./ToolControls";

const MODE_META: Record<LookupMode, { label: string; placeholder: string; sample: string; hint: string }> = {
  dns: {
    label: "DNS records",
    placeholder: "example.com",
    sample: "example.com",
    hint: "Reads DNS records through Google Public DNS.",
  },
  ip: {
    label: "IP info",
    placeholder: "8.8.8.8 (or leave empty for your own IP)",
    sample: "8.8.8.8",
    hint: "Shows location, network and timezone data for an IP address through ipinfo.io.",
  },
  whois: {
    label: "WHOIS (RDAP)",
    placeholder: "example.com or 8.8.8.8",
    sample: "example.com",
    hint: "Reads registration data through RDAP, the modern WHOIS service. Domains and IP addresses are supported.",
  },
};

export function NetworkLookup({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [mode, setMode] = useState<LookupMode>("dns");
  const [input, setInput] = useState("");
  const [dnsType, setDnsType] = useState<DnsType>("A");
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<LookupOutcome | null>(null);
  const [error, setError] = useState<string | null>(null);

  const meta = MODE_META[mode];

  const switchMode = (next: LookupMode) => {
    setMode(next);
    setOutcome(null);
    setError(null);
  };

  const lookUp = async () => {
    if (mode !== "ip" && !input.trim()) {
      setError(mode === "dns" ? "Enter a domain name, like example.com." : "Enter a domain name or an IP address.");
      return;
    }
    setBusy(true);
    setError(null);
    setOutcome(null);
    try {
      const result = await runLookup(mode, input, dnsType);
      if (result.error) setError(result.error);
      setOutcome(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The lookup failed. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const useSample = () => {
    setInput(meta.sample);
    setOutcome(null);
    setError(null);
  };

  const clear = () => {
    setInput("");
    setOutcome(null);
    setError(null);
  };

  const queryText = mode === "dns" ? `${dnsType} ${input.trim()}` : input.trim();
  const json = outcome?.json ? JSON.stringify(outcome.json, null, 2) : "";
  const rowsText = outcome?.rows.map((row) => `${row.label}: ${row.value}`).join("\n") ?? "";

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <OptionButton active={mode === "dns"} accent={accent} onClick={() => switchMode("dns")}>DNS</OptionButton>
        <OptionButton active={mode === "ip"} accent={accent} onClick={() => switchMode("ip")}>IP info</OptionButton>
        <OptionButton active={mode === "whois"} accent={accent} onClick={() => switchMode("whois")}>WHOIS</OptionButton>
        <ActionButton onClick={useSample}>
          <Sparkles className="h-3.5 w-3.5" /> Sample
        </ActionButton>
        <ActionButton onClick={clear} disabled={!input && !outcome && !error}>
          <Trash2 className="h-3.5 w-3.5" /> Clear
        </ActionButton>
        <ActionButton onClick={() => { void lookUp(); }} disabled={busy || (mode !== "ip" && !input.trim())} className="ml-auto" title="Run the lookup">
          <Search className="h-3.5 w-3.5" /> {busy ? "Looking up…" : "Look up"}
        </ActionButton>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label="Query">
            <CopyIconButton text={queryText} title="Copy query" />
          </PaneHeader>
          <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-5 md:h-96">
            {mode === "dns" && (
              <>
                <p className="mb-2 font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Record type</p>
                <div className="mb-5 flex flex-wrap gap-2">
                  {DNS_TYPES.map((type) => (
                    <OptionButton key={type} active={dnsType === type} accent={accent} onClick={() => setDnsType(type)}>
                      {type}
                    </OptionButton>
                  ))}
                </div>
              </>
            )}
            <label className="block">
              <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[.16em] text-white/40">{meta.label}</span>
              <input
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void lookUp();
                  }
                }}
                spellCheck={false}
                autoComplete="off"
                aria-label={meta.label}
                placeholder={meta.placeholder}
                className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 font-mono text-xs text-white/85 outline-none transition placeholder:text-white/25 focus:border-white/25"
              />
            </label>
            {error && <p className="mt-2 text-xs leading-relaxed text-rose-300">{error}</p>}
            <p className="mt-4 text-xs leading-relaxed text-white/40">{meta.hint}</p>
            <p className="mt-3 text-xs leading-relaxed text-white/40">
              The lookup asks a free public service from your browser, so it needs internet. Some networks or
              registries may block browser requests. DNS uses dns.google, IP info uses ipinfo.io and WHOIS uses rdap.org.
            </p>
          </div>
        </div>

        <div>
          <PaneHeader label={outcome?.rows.length ? `Result (${outcome.rows.length})` : "Result"}>
            <CopyIconButton text={json || rowsText} title="Copy result as JSON" />
          </PaneHeader>
          <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 md:h-96">
            {busy ? (
              <div className="flex h-full items-center justify-center">
                <p className="font-mono text-xs text-white/50">Looking up…</p>
              </div>
            ) : error ? (
              <div className="flex h-full items-center justify-center">
                <p className="max-w-sm text-center font-mono text-xs leading-relaxed text-rose-200/80">{error}</p>
              </div>
            ) : !outcome ? (
              <div className="flex h-full items-center justify-center">
                <p className="font-mono text-xs leading-relaxed text-white/35">
                  Pick a lookup type, enter a value and press “Look up”.
                </p>
              </div>
            ) : outcome.rows.length === 0 ? (
              <div className="flex h-full items-center justify-center">
                <p className="max-w-sm text-center font-mono text-xs leading-relaxed text-white/45">
                  {outcome.note ?? "No data was found."}
                </p>
              </div>
            ) : (
              <>
                {outcome.note && <p className="mb-3 text-xs text-amber-200/80">{outcome.note}</p>}
                <div className="mb-4 grid gap-2">
                  {outcome.rows.map((row, index) => (
                    <div key={`${row.label}-${index}`} className="rounded-xl border border-white/[.08] bg-white/[0.02] px-4 py-2.5">
                      <p className="font-mono text-[10px] uppercase tracking-[.16em] text-white/40">{row.label}</p>
                      <p className="mt-1 select-text break-all font-mono text-xs text-white/85">{row.value}</p>
                    </div>
                  ))}
                </div>
                <p className="mb-2 font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Raw response</p>
                <OutputPanel height="h-40">{json.length > 20000 ? `${json.slice(0, 20000)}\n… (shortened)` : json}</OutputPanel>
              </>
            )}
          </div>
        </div>
      </div>

      <p className={footerClass}>Needs internet · Uses free public lookup services from your browser</p>
    </div>
  );
}
