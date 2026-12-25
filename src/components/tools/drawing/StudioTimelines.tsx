import { useEffect, useRef } from "react";
import { Copy, Eye, EyeOff, Pause, Play, Plus, Repeat, SkipBack, Trash2 } from "lucide-react";
import type { Ease, Keyframe } from "./types";
import { clamp } from "./util";
import { StudioSelect } from "./studioUi";

export function FrameThumb({ canvas, tick, width = 64, height = 44 }: { canvas: HTMLCanvasElement; tick: number; width?: number; height?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const target = ref.current;
    if (!target) return;
    target.width = width;
    target.height = height;
    const ctx = target.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#20242e";
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = false;
    try {
      ctx.drawImage(canvas, 0, 0, width, height);
    } catch {
      /* frame not ready */
    }
  }, [canvas, tick, width, height]);
  return <canvas ref={ref} style={{ width, height }} className="block rounded-md border border-white/10" />;
}

export function PixelTimeline({
  frames,
  activeFrame,
  tick,
  fps,
  playing,
  onion,
  onSelect,
  onAdd,
  onDuplicate,
  onDelete,
  onToggleOnion,
  onTogglePlay,
  onFps,
}: {
  frames: HTMLCanvasElement[];
  activeFrame: number;
  tick: number;
  fps: number;
  playing: boolean;
  onion: boolean;
  onSelect: (index: number) => void;
  onAdd: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onToggleOnion: () => void;
  onTogglePlay: () => void;
  onFps: (fps: number) => void;
}) {
  const btn = "inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 px-2.5 text-[11px] font-semibold text-white/70 transition hover:border-white/25 hover:text-white disabled:cursor-not-allowed disabled:opacity-30";
  return (
    <div className="ds-timeline flex flex-none items-center gap-3 border-t border-white/[0.07] bg-[#0c0f14] px-3 py-2">
      <div className="ds-frame-controls flex shrink-0 items-center gap-1.5">
        <button type="button" className={btn} onClick={onAdd} title="Add empty frame">
          <Plus className="h-3.5 w-3.5" /> Frame
        </button>
        <button type="button" className={btn} onClick={onDuplicate} title="Duplicate current frame">
          <Copy className="h-3.5 w-3.5" /> Copy
        </button>
        <button type="button" className={btn} onClick={onDelete} disabled={frames.length <= 1} title="Delete current frame">
          <Trash2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          className={btn + (onion ? " border-orange-400/60 bg-orange-400/10 text-orange-100" : "")}
          onClick={onToggleOnion}
          title="Toggle onion skin"
        >
          {onion ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />} Onion
        </button>
        <button type="button" className={btn} onClick={onTogglePlay} title={playing ? "Stop animation" : "Play animation"}>
          {playing ? <Pause className="h-3.5 w-3.5 text-orange-300" /> : <Play className="h-3.5 w-3.5" />} {playing ? "Stop" : "Play"}
        </button>
        <label className="ml-1 flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-white/40">
          FPS
          <input
            type="number"
            min={1}
            max={30}
            value={fps}
            onChange={(e) => onFps(clamp(Math.round(Number(e.target.value) || 8), 1, 30))}
            className="ds-num w-12 rounded-lg border border-white/10 bg-black/40 px-1.5 py-1 font-mono text-[11px] text-white/80 outline-none focus:border-white/25"
          />
        </label>
        <span className="ml-1 font-mono text-[10px] text-white/35">
          {activeFrame + 1} / {frames.length}
        </span>
      </div>
      <div className="ds-frame-list ds-scroll flex flex-1 items-center gap-2 overflow-x-auto pb-1">
        {frames.map((frame, i) => (
          <button
            key={i}
            type="button"
            onClick={() => onSelect(i)}
            className={
              "group relative shrink-0 rounded-lg p-0.5 transition " +
              (i === activeFrame ? "bg-orange-400/80 shadow-[0_0_0_1px_rgba(255,138,76,.6)]" : "hover:bg-white/10")
            }
            title={`Frame ${i + 1}`}
          >
            <FrameThumb canvas={frame} tick={tick} />
            <span className="absolute bottom-1 right-1.5 rounded bg-black/60 px-1 font-mono text-[8px] text-white/80">{i + 1}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export interface TrackTarget {
  id: string;
  label: string;
  kind: "layer" | "object";
}

const diamond = "absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[2px] border transition";

export function MotionTimeline({
  targets,
  selectedTrack,
  tracks,
  duration,
  fps,
  time,
  playing,
  loop,
  ease,
  onSelectTrack,
  onTime,
  onTogglePlay,
  onToggleLoop,
  onDuration,
  onFps,
  onEase,
  onDeleteKeyframe,
}: {
  targets: TrackTarget[];
  selectedTrack: string;
  tracks: Record<string, Keyframe[]>;
  duration: number;
  fps: number;
  time: number;
  playing: boolean;
  loop: boolean;
  ease: Ease;
  onSelectTrack: (id: string) => void;
  onTime: (t: number) => void;
  onTogglePlay: () => void;
  onToggleLoop: () => void;
  onDuration: (seconds: number) => void;
  onFps: (fps: number) => void;
  onEase: (ease: Ease) => void;
  onDeleteKeyframe: (trackId: string, index: number) => void;
}) {
  const pct = (t: number) => `${clamp(t / Math.max(0.1, duration), 0, 1) * 100}%`;
  const ticks: number[] = [];
  const step = duration <= 3 ? 0.5 : duration <= 8 ? 1 : Math.max(1, Math.round(duration / 8));
  for (let t = 0; t <= duration + 0.0001; t += step) ticks.push(Math.round(t * 100) / 100);
  const btn = "inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 px-2.5 text-[11px] font-semibold text-white/70 transition hover:border-white/25 hover:text-white";

  return (
    <div className="flex max-h-[220px] flex-none flex-col border-t border-white/[0.07] bg-[#0c0f14]">
      <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.06] px-3 py-2">
        <button type="button" className={btn} onClick={onTogglePlay} title={playing ? "Pause" : "Play"}>
          {playing ? <Pause className="h-3.5 w-3.5 text-orange-300" /> : <Play className="h-3.5 w-3.5" />}
          {playing ? "Pause" : "Play"}
        </button>
        <button type="button" className={btn} onClick={() => onTime(0)} title="Back to start">
          <SkipBack className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          className={btn + (loop ? " border-orange-400/60 bg-orange-400/10 text-orange-100" : "")}
          onClick={onToggleLoop}
          title="Loop playback"
        >
          <Repeat className="h-3.5 w-3.5" /> Loop
        </button>
        <span className="font-mono text-[11px] text-white/70">
          {time.toFixed(2)}s / {duration.toFixed(2)}s
        </span>
        <label className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-white/40">
          Length
          <input
            type="number"
            min={0.5}
            max={60}
            step={0.5}
            value={duration}
            onChange={(e) => onDuration(clamp(Number(e.target.value) || 5, 0.5, 60))}
            className="ds-num w-14 rounded-lg border border-white/10 bg-black/40 px-1.5 py-1 font-mono text-[11px] text-white/80 outline-none focus:border-white/25"
          />
        </label>
        <label className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-white/40">
          FPS
          <input
            type="number"
            min={6}
            max={60}
            value={fps}
            onChange={(e) => onFps(clamp(Math.round(Number(e.target.value) || 24), 6, 60))}
            className="ds-num w-12 rounded-lg border border-white/10 bg-black/40 px-1.5 py-1 font-mono text-[11px] text-white/80 outline-none focus:border-white/25"
          />
        </label>
        <label className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-white/40">
          Ease
          <StudioSelect
            value={ease}
            onChange={(v) => onEase(v as Ease)}
            options={[
              { value: "linear", label: "Linear" },
              { value: "easeIn", label: "Ease in" },
              { value: "easeOut", label: "Ease out" },
              { value: "easeInOut", label: "Ease in-out" },
            ]}
            title="Easing"
            className="w-[96px] !py-1 text-[10px]"
          />
        </label>
        <span className="ml-auto hidden font-mono text-[9px] uppercase tracking-wider text-white/30 sm:inline">Click a lane to move the playhead · click a diamond to jump</span>
      </div>
      <div className="ds-scroll flex-1 overflow-y-auto px-3 py-1">
        <div className="flex items-stretch">
          <div className="w-36 shrink-0 border-r border-white/[0.06] pr-2">
            <div className="h-6" />
            {targets.map((target) => (
              <button
                key={target.id}
                type="button"
                onClick={() => onSelectTrack(target.id)}
                className={
                  "flex h-8 w-full items-center gap-1.5 truncate rounded-lg px-2 text-left text-[11px] transition " +
                  (selectedTrack === target.id ? "bg-orange-400/15 text-orange-100" : "text-white/55 hover:bg-white/5")
                }
                title={target.label}
              >
                <span className={"h-1.5 w-1.5 shrink-0 rounded-full " + (target.kind === "layer" ? "bg-sky-400" : "bg-emerald-400")} />
                <span className="truncate">{target.label}</span>
              </button>
            ))}
          </div>
          <div className="relative min-w-0 flex-1 pl-2">
            <div className="relative h-6 border-b border-white/[0.06]">
              {ticks.map((t) => (
                <span key={t} className="absolute top-1 -translate-x-1/2 font-mono text-[9px] text-white/35" style={{ left: pct(t) }}>
                  {t}s
                </span>
              ))}
            </div>
            {targets.map((target) => {
              const list = tracks[target.id] ?? [];
              return (
                <div
                  key={target.id}
                  className="relative h-8 cursor-copy border-b border-white/[0.04]"
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const t = clamp((e.clientX - rect.left) / rect.width, 0, 1) * duration;
                    onSelectTrack(target.id);
                    onTime(Math.round(t * 100) / 100);
                  }}
                >
                  <div className="absolute inset-x-0 top-1/2 h-px bg-white/[0.06]" />
                  {list.map((k, i) => (
                    <button
                      key={`${k.t}-${i}`}
                      type="button"
                      className={diamond + (selectedTrack === target.id ? " border-orange-300 bg-orange-400" : " border-white/60 bg-white/30 hover:bg-white/70")}
                      style={{ left: pct(k.t) }}
                      title={`t = ${k.t.toFixed(2)}s · x ${k.x} y ${k.y} scale ${k.scale} rotate ${k.rotation}° opacity ${k.opacity}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectTrack(target.id);
                        onTime(k.t);
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        onDeleteKeyframe(target.id, i);
                      }}
                    />
                  ))}
                </div>
              );
            })}
            <div className="pointer-events-none absolute bottom-0 top-0 w-px bg-orange-300/90" style={{ left: `calc(0.5rem + ${pct(time)})` }}>
              <span className="absolute -top-0.5 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 bg-orange-300" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
