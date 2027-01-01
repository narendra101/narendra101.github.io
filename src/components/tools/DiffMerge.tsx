import { useMemo, useState } from "react";
import { ArrowLeftRight, Sparkles, Trash2 } from "lucide-react";
import { buildMerged, mergeBlocks, mergeChangeCount } from "./merge";
import type { MergeChoice } from "./merge";
import { ActionButton, CopyButton, CopyIconButton, ErrorPanel, OutputPanel, PaneHeader, accentOf, footerClass } from "./ToolControls";

const SAMPLE_A = `function greet(name) {
  const title = "Hello";
  const count = 2;
  return \`\${title}, \${name}!\`;
}

console.log(greet("World"));`;

const SAMPLE_B = `function greet(name) {
  const title = "Hi";
  const count = 3;
  const excited = true;
  const end = excited ? "!" : ".";
  return \`\${title}, \${name}\${end}\`;
}

console.log(greet("World"));`;

const CHOICES: { value: MergeChoice; label: string }[] = [
  { value: "left", label: "Keep A" },
  { value: "right", label: "Keep B" },
  { value: "both", label: "Keep both" },
];

export function DiffMerge({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const [leftText, setLeftText] = useState("");
  const [rightText, setRightText] = useState("");
  const [choices, setChoices] = useState<Record<number, MergeChoice>>({});

  const { blocks, error } = useMemo(() => mergeBlocks(leftText, rightText), [leftText, rightText]);
  const merged = useMemo(() => buildMerged(blocks, choices), [blocks, choices]);
  const changes = blocks.filter((block) => block.type === "change");
  const changeCount = mergeChangeCount(blocks);
  const leftCopy = `# Version A\n${leftText}\n\n# Version B\n${rightText}`;

  const updateLeft = (value: string) => {
    setLeftText(value);
    setChoices({});
  };
  const updateRight = (value: string) => {
    setRightText(value);
    setChoices({});
  };
  const useSample = () => {
    setLeftText(SAMPLE_A);
    setRightText(SAMPLE_B);
    setChoices({});
  };
  const swap = () => {
    setLeftText(rightText);
    setRightText(leftText);
    setChoices({});
  };
  const clear = () => {
    setLeftText("");
    setRightText("");
    setChoices({});
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <ActionButton onClick={useSample}>
          <Sparkles className="h-3.5 w-3.5" /> Sample
        </ActionButton>
        <ActionButton onClick={swap} disabled={!leftText && !rightText}>
          <ArrowLeftRight className="h-3.5 w-3.5" /> Swap A and B
        </ActionButton>
        <ActionButton onClick={clear} disabled={!leftText && !rightText}>
          <Trash2 className="h-3.5 w-3.5" /> Clear
        </ActionButton>
        <CopyButton text={merged} label="Copy merged" className="ml-auto" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label="Version A and version B">
            <CopyIconButton text={leftCopy} title="Copy both versions" />
          </PaneHeader>
          <div className="flex h-72 flex-col gap-3 overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 md:h-96">
            <label className="flex min-h-0 flex-1 flex-col">
              <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[.16em] text-rose-200/70">Version A</span>
              <textarea
                value={leftText}
                onChange={(event) => updateLeft(event.target.value)}
                spellCheck={false}
                aria-label="Version A"
                placeholder="Paste the first version here."
                className="min-h-0 flex-1 resize-none rounded-lg border border-white/10 bg-black/40 p-3 font-mono text-xs leading-relaxed text-white/85 outline-none transition placeholder:text-white/25 focus:border-white/25"
              />
            </label>
            <label className="flex min-h-0 flex-1 flex-col">
              <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[.16em] text-emerald-200/70">Version B</span>
              <textarea
                value={rightText}
                onChange={(event) => updateRight(event.target.value)}
                spellCheck={false}
                aria-label="Version B"
                placeholder="Paste the second version here."
                className="min-h-0 flex-1 resize-none rounded-lg border border-white/10 bg-black/40 p-3 font-mono text-xs leading-relaxed text-white/85 outline-none transition placeholder:text-white/25 focus:border-white/25"
              />
            </label>
            <p className="text-xs leading-relaxed text-white/40">
              Changed lines are grouped into blocks. Pick which side to keep for each block on the right.
            </p>
          </div>
        </div>

        <div>
          <PaneHeader label={changeCount > 0 ? `Merge · ${changeCount} change${changeCount === 1 ? "" : "s"}` : "Merge"}>
            <CopyIconButton text={merged} title="Copy merged text" />
          </PaneHeader>
          {error ? (
            <div className="h-72 md:h-96">
              <ErrorPanel message={error} height="h-full" />
            </div>
          ) : (
            <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 md:h-96">
              {!leftText && !rightText ? (
                <div className="flex h-full items-center justify-center">
                  <p className="font-mono text-xs leading-relaxed text-white/35">
                    Paste two versions on the left to see the changed blocks and build a merged result.
                  </p>
                </div>
              ) : (
                <>
                  {changes.length === 0 ? (
                    <p className="mb-4 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] px-4 py-3 text-xs text-emerald-200">
                      The two versions are the same.
                    </p>
                  ) : (
                    <div className="mb-4 grid gap-3">
                      {changes.map((block, index) => {
                        if (block.type !== "change") return null;
                        const choice = choices[block.id] ?? "both";
                        return (
                          <div key={block.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                              <span className="font-mono text-[10px] uppercase tracking-[.16em] text-white/45">
                                Change {index + 1} · A {block.leftStart ? `line ${block.leftStart}` : "new"} · B {block.rightStart ? `line ${block.rightStart}` : "removed"}
                              </span>
                              <div className="flex flex-wrap gap-1.5">
                                {CHOICES.map((item) => (
                                  <button
                                    key={item.value}
                                    type="button"
                                    onClick={() => setChoices((old) => ({ ...old, [block.id]: item.value }))}
                                    aria-pressed={choice === item.value}
                                    className="rounded-full border border-white/15 px-2.5 py-1 text-[11px] font-semibold text-white/65 transition hover:border-white/35 hover:text-white"
                                    style={choice === item.value ? { backgroundColor: accent, borderColor: accent, color: "#101113" } : undefined}
                                  >
                                    {item.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <div className="grid gap-1 font-mono text-[11px] leading-relaxed">
                              {block.left.length > 0 && (
                                <div className="overflow-auto rounded-lg bg-rose-400/[0.08] px-3 py-2 text-rose-100">
                                  {block.left.map((line, lineIndex) => (
                                    <pre key={lineIndex} className="whitespace-pre-wrap break-words">- {line || " "}</pre>
                                  ))}
                                </div>
                              )}
                              {block.right.length > 0 && (
                                <div className="overflow-auto rounded-lg bg-emerald-400/[0.08] px-3 py-2 text-emerald-100">
                                  {block.right.map((line, lineIndex) => (
                                    <pre key={lineIndex} className="whitespace-pre-wrap break-words">+ {line || " "}</pre>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Merged result</p>
                  <OutputPanel height="h-36">{merged || "(empty)"}</OutputPanel>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <p className={footerClass}>The text stays on your device · Runs in your browser</p>
    </div>
  );
}
