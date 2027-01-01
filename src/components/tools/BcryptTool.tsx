import { useState } from "react";
import bcrypt from "bcryptjs";
import { KeyRound, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
import { ActionButton, CopyIconButton, ErrorPanel, OptionButton, OutputPanel, PaneHeader, StatusBadge, accentOf, footerClass } from "./ToolControls";

type Mode = "hash" | "verify";

const ROUNDS = [4, 6, 8, 10, 12];
const SAMPLE_PASSWORD = "correct-horse-battery-42";
const HASH_PATTERN = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;

const inputBox = "h-40 w-full resize-y rounded-xl border border-white/10 bg-black/40 p-4 font-mono text-xs leading-relaxed text-white/85 outline-none transition placeholder:text-white/25 focus:border-white/25";

export function BcryptTool({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [mode, setMode] = useState<Mode>("hash");
  const [rounds, setRounds] = useState(10);
  const [password, setPassword] = useState("");
  const [hashInput, setHashInput] = useState("");
  const [output, setOutput] = useState("");
  const [note, setNote] = useState("");
  const [matched, setMatched] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setOutput("");
    setNote("");
    setMatched(null);
    setError(null);
  };

  const switchMode = (next: Mode) => {
    setMode(next);
    reset();
  };

  const clearAll = () => {
    setPassword("");
    setHashInput("");
    reset();
  };

  const pickSample = async () => {
    reset();
    if (mode === "hash") {
      setPassword(SAMPLE_PASSWORD);
      return;
    }
    setBusy(true);
    try {
      const value = await bcrypt.hash(SAMPLE_PASSWORD, 8);
      setPassword(SAMPLE_PASSWORD);
      setHashInput(value);
    } catch {
      setError("The sample could not be made.");
    } finally {
      setBusy(false);
    }
  };

  const runHash = async () => {
    if (!password) { setError("Add a password first."); return; }
    setBusy(true);
    reset();
    const start = performance.now();
    try {
      const value = await bcrypt.hash(password, rounds);
      setOutput(value);
      setNote(`Took ${Math.round(performance.now() - start)} ms at cost ${rounds}. A new salt is made each time.`);
    } catch {
      setError("The password could not be hashed.");
    } finally {
      setBusy(false);
    }
  };

  const runVerify = async () => {
    const hash = hashInput.trim();
    if (!password) { setError("Add the password to check."); return; }
    if (!hash) { setError("Add the bcrypt hash to check against."); return; }
    if (!HASH_PATTERN.test(hash)) {
      setError("This is not a bcrypt hash. A bcrypt hash starts with $2a$, $2b$ or $2y$ and has 60 characters.");
      return;
    }
    setBusy(true);
    reset();
    try {
      const ok = await bcrypt.compare(password, hash);
      setMatched(ok);
      setOutput(ok ? "Match — the password fits this hash." : "No match — the password does not fit this hash.");
    } catch {
      setError("The hash could not be checked.");
    } finally {
      setBusy(false);
    }
  };

  const run = mode === "hash" ? runHash : runVerify;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <OptionButton active={mode === "hash"} accent={accent} onClick={() => switchMode("hash")}>Hash</OptionButton>
        <OptionButton active={mode === "verify"} accent={accent} onClick={() => switchMode("verify")}>Verify</OptionButton>
        <span className="mx-1 hidden h-5 w-px bg-white/10 sm:block" />
        {mode === "hash" && (
          <>
            <span className="font-mono text-[10px] uppercase tracking-[.14em] text-white/35">Cost</span>
            {ROUNDS.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setRounds(value)}
                aria-pressed={rounds === value}
                className={"rounded-full border px-3 py-2 text-xs font-semibold transition " + (rounds === value ? "border-white/40 bg-white/10 text-white" : "border-white/10 text-white/60 hover:border-white/25 hover:text-white")}
              >
                {value}
              </button>
            ))}
          </>
        )}
        <span className="mx-1 hidden h-5 w-px bg-white/10 sm:block" />
        <ActionButton onClick={() => { void pickSample(); }} disabled={busy}>
          <Sparkles className="h-3.5 w-3.5" /> Sample
        </ActionButton>
        <ActionButton onClick={clearAll} disabled={!password && !hashInput}>
          <Trash2 className="h-3.5 w-3.5" /> Clear
        </ActionButton>
        <button
          type="button"
          onClick={() => { void run(); }}
          disabled={busy}
          className="ml-auto inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50"
          style={{ backgroundColor: accent, color: "#101113" }}
        >
          {mode === "hash" ? <KeyRound className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
          {busy ? "Working…" : mode === "hash" ? "Hash password" : "Verify password"}
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-4">
          <div>
            <PaneHeader label="Password">
              <CopyIconButton text={password} title="Copy password" />
            </PaneHeader>
            <textarea
              value={password}
              onChange={(event) => { setPassword(event.target.value); reset(); }}
              spellCheck={false}
              autoComplete="off"
              aria-label="Password"
              placeholder={mode === "hash" ? "Type the password to hash." : "Type the password to check."}
              className={inputBox}
            />
          </div>

          {mode === "verify" && (
            <div>
              <PaneHeader label="Bcrypt hash">
                <CopyIconButton text={hashInput} title="Copy hash" />
              </PaneHeader>
              <textarea
                value={hashInput}
                onChange={(event) => { setHashInput(event.target.value); reset(); }}
                spellCheck={false}
                autoComplete="off"
                aria-label="Bcrypt hash"
                placeholder="Paste a bcrypt hash, for example $2b$10$..."
                className={inputBox}
              />
            </div>
          )}
        </div>

        <div>
          <PaneHeader label={mode === "hash" ? "Bcrypt hash" : "Check result"}>
            {matched !== null && <StatusBadge error={!matched}>{matched ? "Match" : "No match"}</StatusBadge>}
            <CopyIconButton text={output} title="Copy output" />
          </PaneHeader>

          {error ? (
            <ErrorPanel message={error} height="h-40" />
          ) : (
            <OutputPanel height={mode === "verify" ? "h-40" : "h-40"}>
              {output || (
                <span className="text-white/25">
                  {mode === "hash"
                    ? "Press “Hash password” to make a bcrypt hash. It runs slowly on purpose."
                    : "Press “Verify password” to check the password against the hash."}
                </span>
              )}
            </OutputPanel>
          )}

          {note && <p className="mt-3 font-mono text-[10px] uppercase tracking-[.14em] text-white/35">{note}</p>}
          <p className="mt-3 font-mono text-[10px] uppercase tracking-[.14em] text-white/35">
            bcrypt runs in your browser · The password never leaves this page
          </p>
        </div>
      </div>

      <p className={footerClass}>
        {password.length > 0 ? `${password.length} characters in` : "No password yet"} · Runs in your browser
      </p>
    </div>
  );
}
