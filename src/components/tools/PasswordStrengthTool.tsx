import { useMemo, useState } from "react";
import { Check, Sparkles, Trash2, X } from "lucide-react";
import { checkPassword } from "./passwordScore";
import { ActionButton, CopyButton, CopyIconButton, PaneHeader, footerClass } from "./ToolControls";

const SAMPLE = "Correct-Horse-Battery-42!";

const SCORE_STYLES = [
  { bar: "bg-rose-400", text: "text-rose-300" },
  { bar: "bg-orange-400", text: "text-orange-300" },
  { bar: "bg-amber-300", text: "text-amber-200" },
  { bar: "bg-lime-300", text: "text-lime-200" },
  { bar: "bg-emerald-300", text: "text-emerald-300" },
];

export function PasswordStrength() {
  const [password, setPassword] = useState("");
  const report = useMemo(() => checkPassword(password), [password]);
  const style = SCORE_STYLES[report.score];
  const lit = Math.max(1, report.score);
  const reportText = password
    ? [
        `Strength: ${report.label}`,
        `Entropy: about ${report.entropy} bits`,
        `Offline crack time: ${report.crackTime}`,
        ...report.checks.map((check) => `${check.pass ? "OK" : "Fix"}: ${check.label}`),
      ].join("\n")
    : "";

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <ActionButton onClick={() => setPassword(SAMPLE)}>
          <Sparkles className="h-3.5 w-3.5" /> Sample
        </ActionButton>
        <ActionButton onClick={() => setPassword("")} disabled={!password}>
          <Trash2 className="h-3.5 w-3.5" /> Clear
        </ActionButton>
        <CopyButton text={reportText} label="Copy report" className="ml-auto" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label="Password">
            <CopyIconButton text={password} title="Copy input" />
          </PaneHeader>
          <textarea
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            spellCheck={false}
            autoComplete="off"
            aria-label="Password"
            placeholder="Type a password to check."
            className="h-40 w-full resize-y rounded-xl border border-white/10 bg-black/40 p-4 font-mono text-xs leading-relaxed text-white/85 outline-none transition placeholder:text-white/25 focus:border-white/25"
          />
          <p className="mt-3 font-mono text-[10px] uppercase tracking-[.14em] text-white/35">
            Checked in your browser · Nothing is sent or saved
          </p>
        </div>

        <div>
          <PaneHeader label="Strength report">
            <CopyIconButton text={reportText} title="Copy report" />
          </PaneHeader>

          <div className="min-h-56 rounded-xl border border-white/10 bg-black/40 p-5">
            {!password ? (
              <p className="font-mono text-xs text-white/25">The report appears here as you type.</p>
            ) : (
              <>
                <div className="mb-3 flex items-baseline justify-between gap-3">
                  <span className={"text-xl font-bold tracking-tight " + style.text}>{report.label}</span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-white/35">Score {report.score + 1} of 5</span>
                </div>
                <div className="mb-5 grid grid-cols-4 gap-1.5">
                  {[1, 2, 3, 4].map((step) => (
                    <div key={step} className={"h-2 rounded-full transition " + (step <= lit ? style.bar : "bg-white/10")} />
                  ))}
                </div>

                <dl className="mb-5 grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-white/[.08] bg-white/[0.02] px-3 py-2.5">
                    <dt className="font-mono text-[10px] uppercase tracking-[.14em] text-white/35">Entropy</dt>
                    <dd className="mt-1 font-mono text-sm text-white/85">about {report.entropy} bits</dd>
                  </div>
                  <div className="rounded-lg border border-white/[.08] bg-white/[0.02] px-3 py-2.5">
                    <dt className="font-mono text-[10px] uppercase tracking-[.14em] text-white/35">Offline crack time</dt>
                    <dd className="mt-1 font-mono text-sm text-white/85">{report.crackTime}</dd>
                  </div>
                </dl>

                <div className="grid gap-1.5">
                  {report.checks.map((check) => (
                    <div key={check.label} className="flex items-center gap-2 text-xs">
                      {check.pass ? <Check className="h-3.5 w-3.5 shrink-0 text-emerald-300" /> : <X className="h-3.5 w-3.5 shrink-0 text-rose-300/80" />}
                      <span className={check.pass ? "text-white/75" : "text-white/45"}>{check.label}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <p className={footerClass}>
        Crack time is a rough estimate, not a promise · Runs in your browser
      </p>
    </div>
  );
}
