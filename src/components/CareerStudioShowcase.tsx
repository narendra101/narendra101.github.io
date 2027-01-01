import { useEffect, useState } from "react";
import { ArrowUpRight, Mail, Pause, Play, Video } from "lucide-react";

const setupLink =
  "mailto:narendra11470@gmail.com?subject=Career%20Studio%20setup%20help&body=Hi%20Narendra%2C%0A%0AI%27d%20like%20help%20setting%20up%20Career%20Studio.%0A";

export function CareerStudioShowcase() {
  const [animate, setAnimate] = useState(false);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setAnimate(!preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);

  return (
    <article className="overflow-hidden rounded-3xl border border-violet-300/20 bg-gradient-to-br from-[#211b32] via-[#131724] to-[#101820] shadow-2xl shadow-black/25">
      <div className="p-6 md:p-9">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <span className="rounded-full border border-violet-300/25 bg-violet-300/10 px-3 py-1 font-mono text-[11px] uppercase tracking-widest text-violet-200">
            Featured project
          </span>
          <span className="font-mono text-[11px] uppercase tracking-widest text-white/45">Chrome extension · Local AI</span>
        </div>
        <h3 className="text-3xl font-semibold tracking-tight text-white md:text-5xl">Career Studio</h3>
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-white/70 md:text-lg">
          A Chrome side panel that retrieves relevant career facts, drafts editable application answers,
          and prepares tailored resumes for review. It can reduce repetitive typing and help you work
          through applications faster.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          {["Chrome Extension", "Python", "RAG", "SQLite FTS5", "Local AI"].map((tag) => (
            <span key={tag} className="rounded-md border border-white/10 bg-white/5 px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-white/65">
              {tag}
            </span>
          ))}
        </div>
      </div>
      <div className="mx-4 overflow-hidden rounded-2xl border border-white/10 bg-[#10121d] md:mx-9">
        <img
          src={animate ? "/career-studio-panel.gif" : "/career-studio-panel.png"}
          alt="Career Studio side panel retrieving suggestions beside a fictional job application"
          width={1440}
          height={900}
          loading="lazy"
          className="block h-auto w-full"
        />
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-4 py-3">
          <p className="text-xs text-white/55">Interface walkthrough · Fictional profile and job data</p>
          <button
            type="button"
            onClick={() => setAnimate((value) => !value)}
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-white/75 transition hover:border-violet-300/60 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-300"
          >
            {animate ? <Pause size={14} /> : <Play size={14} />}
            {animate ? "Pause animation" : "Play animation"}
          </button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 p-6 md:p-9">
        <a
          href="/career-studio-demo.mp4"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-xl bg-violet-200 px-4 py-3 text-sm font-semibold text-[#211b32] transition hover:bg-white"
        >
          <Video size={17} /> Watch video <ArrowUpRight size={15} />
        </a>
        <a
          href={setupLink}
          className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-3 text-sm font-semibold text-white/85 transition hover:border-violet-300/60 hover:text-white"
        >
          <Mail size={17} /> Request setup help
        </a>
        <p className="w-full text-xs leading-relaxed text-white/50">
          Local setup is required. Review suggestions and uploads before submitting an application.
        </p>
      </div>
    </article>
  );
}
