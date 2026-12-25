import { useMemo } from "react";
import { ArrowUpRight } from "lucide-react";
import { Link } from "../../router";
import { tools } from "./toolRegistry";
import { isLive } from "./liveTools";
import { ToolStatusPill } from "./ToolStatusPill";

export const Tools = ({ themeColor }: { themeColor?: string }) => {
  const sectionAccent = themeColor?.toLowerCase() === "#ffad6c" ? "#f97316" : themeColor;
  const openTools = useMemo(() => tools.filter(isLive), []);

  return (
    <section id="tools" className="py-32 px-6">
      <div className="max-w-5xl mx-auto">
        <div className="mb-10 text-right">
          <h2 className="text-4xl md:text-6xl font-bold tracking-tight mb-4 italic font-serif">Tools</h2>
          <p className="mb-4 text-sm text-white/50">Small utilities that run fully in your browser. No uploads, no accounts.</p>
          <div className="h-1 w-20 bg-orange-500 ml-auto" style={sectionAccent ? { backgroundColor: sectionAccent } : undefined} />
        </div>

        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <p className="font-mono text-[10px] uppercase tracking-[.16em] text-white/35">
            {openTools.length} live · {tools.length} planned
          </p>
          <Link
            href="/tools"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-4 py-2 text-xs font-semibold text-white/80 transition hover:border-white/25 hover:text-white"
          >
            Browse all tools <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {openTools.map((tool) => (
            <Link
              key={tool.id}
              href={`/tools/${tool.id}`}
              className="group relative block rounded-2xl border border-white/10 bg-white/[0.02] p-5 text-left transition-all hover:border-white/20 hover:bg-white/[0.04]"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-base font-semibold tracking-tight text-white/90">{tool.name}</h3>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-white/50 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white" />
              </div>
              <p className="mt-2 text-sm leading-relaxed text-white/50">{tool.description}</p>
              <div className="mt-5 flex items-center justify-between gap-2">
                <ToolStatusPill tool={tool} />
                <span className="font-mono text-[10px] tracking-wider text-white/30">T{tool.tier}</span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
};
