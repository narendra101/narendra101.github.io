import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { motion, useReducedMotion, useScroll, useSpring } from "motion/react";
import { ArrowLeft, ArrowUpRight, Lock } from "lucide-react";
import { SignalNav } from "../SignalNav";
import { ErrorBoundary } from "../ErrorBoundary";
import { Link } from "../../router";
import { tools, toolCategories, type ToolCategory } from "./toolRegistry";
import { isLive, liveTools } from "./liveTools";
import { ToolStatusPill } from "./ToolStatusPill";

const FlythroughScene = lazy(() => import("../FlythroughScene").then((module) => ({ default: module.FlythroughScene })));

const THEME_COLOR = "#ffad6c";
const ACCENT = "#f97316";

function ToolsLayout({ title, children }: { title: string; children: ReactNode }) {
  const reduceMotion = useReducedMotion();
  const [sceneReady, setSceneReady] = useState(false);
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 90, damping: 26, restDelta: .001 });
  const themeStyle = { "--theme-accent": THEME_COLOR, "--theme-accent-strong": ACCENT } as CSSProperties;

  useEffect(() => {
    const previous = document.title;
    document.title = title;
    return () => { document.title = previous; };
  }, [title]);

  useEffect(() => {
    if (reduceMotion) return;
    const timer = window.setTimeout(() => setSceneReady(true), 650);
    return () => window.clearTimeout(timer);
  }, [reduceMotion]);

  return (
    <div className="flight-portfolio relative min-h-screen overflow-x-clip bg-[#080b0e] text-white selection:bg-orange-300 selection:text-[#101214]" style={themeStyle}>
      <div className="flight-background fixed inset-0 z-0 pointer-events-none" aria-hidden="true">
        {sceneReady && !reduceMotion && <Suspense fallback={null}><FlythroughScene tint={THEME_COLOR} /></Suspense>}
        <div className="flight-background-shade absolute inset-0" />
      </div>
      <motion.div className="flight-progress fixed inset-x-0 top-0 z-[60] h-[2px] origin-left" style={{ scaleX: progress }} />
      <SignalNav />
      <main className="relative z-10">
        <div className="flight-content-section px-6 pb-24 pt-32 md:px-12">
          <div className="mx-auto max-w-[1180px]">{children}</div>
        </div>
      </main>
      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 px-6 py-7 text-[10px] font-mono uppercase tracking-[.13em] text-white/30 md:px-12">
        <span>© {new Date().getFullYear()} Narendra Anyam · Built in a flow state.</span>
      </footer>
    </div>
  );
}

function Heading({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-10 border-b border-white/10 pb-8">
      <p className="flight-kicker mb-4">Developer tools</p>
      <h1 className="mb-3 text-4xl font-bold tracking-tight italic font-serif md:text-6xl">{title}</h1>
      <p className="max-w-2xl text-sm leading-relaxed text-white/55">{description}</p>
      <div className="mt-5 h-1 w-20" style={{ backgroundColor: ACCENT }} />
    </div>
  );
}

function ToolCard({ id, name, description, tier, live }: { id: string; name: string; description: string; tier: number; live: boolean }) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-base font-semibold tracking-tight text-white/90">{name}</h3>
        {live ? (
          <ArrowUpRight className="h-4 w-4 shrink-0 text-white/50 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white" />
        ) : (
          <Lock className="h-3.5 w-3.5 shrink-0 text-white/25" />
        )}
      </div>
      <p className="mt-2 text-sm leading-relaxed text-white/50">{description}</p>
      <div className="mt-5 flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] uppercase tracking-wider text-white/40">{live ? "Open" : "Coming soon"}</span>
        <span className="font-mono text-[10px] tracking-wider text-white/30">T{tier}</span>
      </div>
    </>
  );
  const className =
    "group relative block w-full rounded-2xl border p-5 text-left transition-all " +
    (live
      ? "border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.04]"
      : "cursor-not-allowed border-white/5 bg-white/[0.01] opacity-60");
  return live ? (
    id === "drawing-studio" ? (
      <a href={`/tools/${id}`} target="_blank" rel="noopener noreferrer" className={className}>{body}</a>
    ) : (
      <Link href={`/tools/${id}`} className={className}>{body}</Link>
    )
  ) : (
    <div className={className} aria-disabled="true">{body}</div>
  );
}

export function ToolsPage() {
  const [filter, setFilter] = useState<"all" | ToolCategory>("all");
  const visibleTools = useMemo(
    () => (filter === "all" ? tools : tools.filter((tool) => tool.category === filter)),
    [filter],
  );
  const liveCount = tools.filter(isLive).length;
  const filters: { id: "all" | ToolCategory; label: string }[] = [
    { id: "all", label: `All (${tools.length})` },
    ...toolCategories.map((category) => ({ id: category.id, label: category.label })),
  ];

  return (
    <ToolsLayout title="Tools · Narendra Anyam">
      <Heading title="Tools" description="Small utilities that run fully in your browser. No uploads, no accounts." />

      <div className="mb-8 flex flex-wrap gap-2">
        {filters.map((item) => {
          const active = filter === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              aria-pressed={active}
              className="rounded-full border px-4 py-2 text-xs font-semibold transition"
              style={active ? { backgroundColor: ACCENT, borderColor: ACCENT, color: "#101113" } : undefined}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <p className="mb-6 font-mono text-[10px] uppercase tracking-[.16em] text-white/35">
        {liveCount} of {tools.length} tools open
      </p>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visibleTools.map((tool, idx) => (
          <motion.div
            key={tool.id}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: Math.min(idx, 8) * 0.03 }}
          >
            <ToolCard id={tool.id} name={tool.name} description={tool.description} tier={tool.tier} live={isLive(tool)} />
          </motion.div>
        ))}
      </div>
    </ToolsLayout>
  );
}

export function ToolPage({ id }: { id: string }) {
  const tool = tools.find((item) => item.id === id);
  const Component = liveTools[id];

  if (!tool || !Component) {
    return (
      <ToolsLayout title="Tool not found · Narendra Anyam">
        <Heading title="Tool not found" description="This tool does not exist yet, or it is not open." />
        <Link
          href="/tools"
          className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-4 py-2 text-xs font-semibold text-white/80 transition hover:border-white/25 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> All tools
        </Link>
      </ToolsLayout>
    );
  }

  return (
    <ToolsLayout title={`${tool.name} · Narendra Anyam`}>
      <Link
        href="/tools"
        className="mb-6 inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3.5 py-1.5 text-xs font-semibold text-white/65 transition hover:border-white/25 hover:text-white"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> All tools
      </Link>

      <div className="mb-8 flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight md:text-5xl">{tool.name}</h1>
          <p className="mt-2 text-sm text-white/55 md:text-base">{tool.description}</p>
        </div>
        <ToolStatusPill tool={tool} />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 md:p-8"
      >
        <ErrorBoundary key={id} scope="tool">
          <Suspense fallback={<p className="font-mono text-xs text-white/35">Loading the tool…</p>}>
            <Component themeColor={THEME_COLOR} />
          </Suspense>
        </ErrorBoundary>
      </motion.div>
    </ToolsLayout>
  );
}
