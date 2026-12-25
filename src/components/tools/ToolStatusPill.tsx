import { CheckCircle2, Loader2, Lock } from "lucide-react";
import type { ToolDef } from "./toolRegistry";

export function ToolStatusPill({ tool }: { tool: ToolDef }) {
  if (tool.status === "live") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-emerald-300">
        <CheckCircle2 className="h-3 w-3" /> Open
      </span>
    );
  }
  if (tool.status === "wip") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-400/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-amber-300">
        <Loader2 className="h-3 w-3 animate-spin" /> In progress
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-white/40">
      <Lock className="h-3 w-3" /> Coming soon
    </span>
  );
}
