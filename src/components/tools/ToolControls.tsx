import { useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { AlertCircle, Check, Copy } from "lucide-react";

export function accentOf(themeColor?: string): string {
  return themeColor?.toLowerCase() === "#ffad6c" ? "#f97316" : (themeColor ?? "#f97316");
}

export const textareaClass =
  "h-72 w-full resize-y rounded-xl border border-white/10 bg-black/40 p-4 font-mono text-xs leading-relaxed text-white/85 outline-none transition placeholder:text-white/25 focus:border-white/25 md:h-96";

export const paneLabelClass = "mb-2 block font-mono text-[10px] uppercase tracking-[.16em] text-white/40";

export const footerClass = "mt-3 font-mono text-[10px] uppercase tracking-[.14em] text-white/35";

export function OptionButton({ active, accent, onClick, children }: { active: boolean; accent: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition"
      style={active ? { backgroundColor: accent, borderColor: accent, color: "#101113" } : undefined}
    >
      {children}
    </button>
  );
}

export function ActionButton({ onClick, disabled, children, className = "", title }: { onClick: () => void; disabled?: boolean; children: ReactNode; className?: string; title?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={"inline-flex items-center gap-1.5 rounded-full border border-white/10 px-4 py-2 text-xs font-semibold text-white/70 transition hover:border-white/25 hover:text-white disabled:cursor-not-allowed disabled:opacity-35 " + className}
    >
      {children}
    </button>
  );
}

export function CopyButton({ text, label = "Copy", className = "" }: { text: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };
  return (
    <ActionButton onClick={copy} disabled={!text} className={className}>
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? "Copied" : label}
    </ActionButton>
  );
}

export function CopyIconButton({ text, getText, title = "Copy" }: { text?: string; getText?: () => string; title?: string }) {
  const [copied, setCopied] = useState(false);
  const canCopy = text !== undefined ? Boolean(text) : Boolean(getText);
  const copy = async () => {
    const value = text !== undefined ? text : (getText?.() ?? "");
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };
  return (
    <button
      type="button"
      onClick={copy}
      disabled={!canCopy}
      title={title}
      aria-label={title}
      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-white/55 transition hover:border-white/25 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
    >
      {copied ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

export function PaneHeader({ label, children }: { label: string; children?: ReactNode }) {
  return (
    <div className="mb-2 flex min-h-6 items-center justify-between gap-2">
      <span className={paneLabelClass + " mb-0"}>{label}</span>
      <div className="flex items-center gap-2">{children}</div>
    </div>
  );
}

export function StatusBadge({ error, children }: { error?: boolean; children: ReactNode }) {
  return (
    <span className={"inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider " + (error ? "text-rose-300" : "text-emerald-300")}>
      {error ? <AlertCircle className="h-3 w-3" /> : <Check className="h-3 w-3" />} {children}
    </span>
  );
}

export function ErrorPanel({ message, height = "h-72 md:h-96" }: { message: string; height?: string }) {
  return (
    <div role="alert" className={`${height} flex items-start gap-3 overflow-auto rounded-xl border border-rose-400/25 bg-rose-400/[0.06] p-4 text-sm leading-relaxed text-rose-200`}>
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span className="break-words">{message}</span>
    </div>
  );
}

export function OutputPanel({ children, height = "h-72 md:h-96" }: { children?: ReactNode; height?: string }) {
  const ref = useRef<HTMLPreElement>(null);
  const onKeyDown = (event: KeyboardEvent<HTMLPreElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "a") {
      const node = ref.current;
      if (!node) return;
      event.preventDefault();
      const range = document.createRange();
      range.selectNodeContents(node);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
  };
  return (
    <pre
      ref={ref}
      tabIndex={0}
      onKeyDown={onKeyDown}
      aria-label="Output"
      className={`${height} cursor-text select-text overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 font-mono text-xs leading-relaxed text-white/85 outline-none transition focus:border-white/25`}
    >
      {children}
    </pre>
  );
}
