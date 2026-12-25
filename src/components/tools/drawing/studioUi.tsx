import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react";
import { Check, ChevronDown } from "lucide-react";

export const miniLabel = "mb-0.5 block font-mono text-[9px] uppercase tracking-wider text-white/35";
export const smallInput = "w-full rounded-lg border border-white/10 bg-black/40 px-2 py-1.5 font-mono text-[11px] text-white/85 outline-none focus:border-white/25";
export const chipBtn =
  "inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.02] px-2 py-1.5 text-[10px] font-semibold text-white/65 transition hover:border-white/25 hover:text-white disabled:cursor-not-allowed disabled:opacity-30";

export function IconButton({
  title,
  onClick,
  active,
  disabled,
  children,
  className = "",
}: {
  title: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={
        "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-30 " +
        (active
          ? "border-orange-400/60 bg-orange-400/15 text-orange-200"
          : "border-white/10 bg-white/[0.02] text-white/60 hover:border-white/25 hover:text-white ") +
        className
      }
    >
      {children}
    </button>
  );
}

export function Section({
  title,
  badge,
  defaultOpen = true,
  children,
}: {
  title: string;
  badge?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-white/[0.06]">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-4 py-3 text-left transition hover:bg-white/[0.02]"
      >
        <span className="font-mono text-[10px] font-semibold uppercase tracking-[.16em] text-white/45">{title}</span>
        <span className="flex items-center gap-2">
          {badge !== undefined && <span className="rounded-full bg-white/[0.06] px-1.5 py-0.5 font-mono text-[9px] text-white/45">{badge}</span>}
          <ChevronDown className={"h-3.5 w-3.5 text-white/35 transition " + (open ? "" : "-rotate-90")} />
        </span>
      </button>
      {open && <div className="space-y-3 px-4 pb-4 pt-0.5">{children}</div>}
    </div>
  );
}

export function SliderRow({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  display,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  display?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider text-white/40">
        <span>{label}</span>
        <span className="normal-case tracking-normal text-white/55">{display ?? value}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="ds-range"
      />
    </label>
  );
}

export function LayerThumb({ canvas, tick }: { canvas: HTMLCanvasElement; tick: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const target = ref.current;
    if (!target) return;
    const ctx = target.getContext("2d");
    if (!ctx) return;
    const w = target.width;
    const h = target.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#20242e";
    ctx.fillRect(0, 0, w, h);
    try {
      ctx.drawImage(canvas, 0, 0, w, h);
    } catch {
      /* layer not ready */
    }
  }, [canvas, tick]);
  return <canvas ref={ref} width={44} height={32} className="block h-8 w-11 shrink-0 rounded-md border border-white/10" />;
}

export interface SelectOption {
  value: string;
  label: string;
}

/** Custom dropdown. Same look in the options bar and the sidebar, with full keyboard control. */
export function StudioSelect({
  value,
  options,
  onChange,
  className = "w-full",
  title,
  ariaLabel,
}: {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  className?: string;
  title?: string;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number; width: number; maxH: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const listId = useId();
  const selected = options.find((o) => o.value === value) ?? options[0];

  const close = useCallback(() => {
    setOpen(false);
    setPos(null);
  }, []);

  const computePos = useCallback(() => {
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return null;
    const width = Math.min(Math.max(r.width, 156), window.innerWidth - 16);
    const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
    const maxH = 288;
    const est = Math.min(options.length * 32 + 10, maxH);
    const below = window.innerHeight - r.bottom - 8;
    const above = r.top - 8;
    if (below >= est || below >= above) {
      return { left, top: r.bottom + 4, width, maxH: Math.min(maxH, Math.max(80, below)) };
    }
    return { left, bottom: window.innerHeight - r.top + 4, width, maxH: Math.min(maxH, Math.max(80, above)) };
  }, [options.length]);

  const openMenu = useCallback(() => {
    const p = computePos();
    if (!p) return;
    setPos(p);
    setHi(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  }, [computePos, options, value]);

  useEffect(() => {
    if (!open) return;
    const onDocDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) close();
    };
    const onWinScroll = (e: Event) => {
      if (listRef.current && e.target instanceof Node && listRef.current.contains(e.target)) return;
      const r = btnRef.current?.getBoundingClientRect();
      if (!r || r.bottom < 0 || r.top > window.innerHeight) {
        close();
        return;
      }
      const next = computePos();
      if (next) setPos(next);
      else close();
    };
    const onResize = () => close();
    document.addEventListener("pointerdown", onDocDown, true);
    window.addEventListener("scroll", onWinScroll, true);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", onDocDown, true);
      window.removeEventListener("scroll", onWinScroll, true);
      window.removeEventListener("resize", onResize);
    };
  }, [open, close, computePos]);

  useEffect(() => {
    if (!open) return;
    const el = itemRefs.current[hi];
    const list = listRef.current;
    if (!el || !list) return;
    // Scroll only the menu itself. scrollIntoView would also scroll the sidebar and close the menu.
    const top = el.offsetTop;
    const bottom = top + el.offsetHeight;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
  }, [open, hi]);

  function pick(v: string) {
    if (v !== value) onChange(v);
    close();
    btnRef.current?.focus();
  }

  function onKeyDown(e: ReactKeyboardEvent<HTMLButtonElement>) {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        e.stopPropagation();
        openMenu();
      }
      return;
    }
    e.stopPropagation();
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setHi((i) => Math.min(options.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHi((i) => Math.max(0, i - 1));
    } else if (e.key === "Home") {
      e.preventDefault();
      setHi(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setHi(options.length - 1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const opt = options[hi];
      if (opt) pick(opt.value);
    } else if (e.key === "Tab") {
      close();
    } else if (e.key.length === 1) {
      const k = e.key.toLowerCase();
      const idx = options.findIndex((o) => o.label.toLowerCase().startsWith(k));
      if (idx >= 0) setHi(idx);
    }
  }

  return (
    <div ref={rootRef} className={"relative " + (className.includes("w-full") ? "w-full" : "inline-block")}>
      <button
        ref={btnRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel ?? title}
        title={title}
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={onKeyDown}
        className={
          "flex items-center justify-between gap-1.5 rounded-lg border bg-black/40 py-1.5 pl-2 pr-1.5 text-left text-[11px] leading-4 text-white/85 outline-none transition " +
          (open ? "border-[#ff8a4c]/60 ring-2 ring-[#ff8a4c]/20 " : "border-white/10 hover:border-white/25 ") +
          className
        }
      >
        <span className="truncate">{selected?.label ?? ""}</span>
        <ChevronDown className={"h-3.5 w-3.5 shrink-0 text-white/40 transition " + (open ? "rotate-180 text-[#ff8a4c]" : "")} />
      </button>
      {open && pos && (
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={ariaLabel ?? title}
          tabIndex={-1}
          className="ds-glass ds-pop ds-scroll fixed z-[200] overflow-y-auto rounded-xl border border-white/10 p-1 shadow-[0_18px_50px_rgba(0,0,0,0.55)]"
          style={{ left: pos.left, top: pos.top, bottom: pos.bottom, width: pos.width, maxHeight: pos.maxH }}
        >
          {options.map((o, i) => {
            const isSel = o.value === value;
            return (
              <button
                key={o.value}
                ref={(el) => {
                  itemRefs.current[i] = el;
                }}
                type="button"
                role="option"
                aria-selected={isSel}
                tabIndex={-1}
                onMouseEnter={() => setHi(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(o.value)}
                className={
                  "flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] transition " +
                  (i === hi ? "bg-white/[0.08] text-white " : "text-white/70 ") +
                  (isSel ? "font-semibold" : "")
                }
              >
                <span className="truncate">{o.label}</span>
                {isSel && <Check className="h-3.5 w-3.5 shrink-0 text-[#ff8a4c]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
