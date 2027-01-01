import { motion } from "motion/react";
import { ArrowUpRight } from "lucide-react";

const projects = [
  {
    name: "Strivex",
    number: "01",
    tagline: "A calm, local-first personal command center.",
    description:
      "Plan tasks on a list or a board, track time, keep a calendar and a stopwatch in one place. It saves on your device, works offline, and needs no account or server.",
    tags: ["React", "TypeScript", "Tauri", "PWA", "Local-first"],
    href: "https://narendra101.github.io/strivex/",
    linkLabel: "Open the app",
  },
  {
    name: "Career Studio",
    number: "02",
    tagline: "A local-first AI workspace for job applications.",
    description:
      "A Chrome side panel and Python service that retrieve relevant career evidence with SQLite FTS5 and optional local embeddings, draft editable answers, and prepare tailored resumes for review. The walkthrough uses synthetic demo data.",
    tags: ["Chrome Extension", "Python", "RAG", "SQLite", "Local AI"],
    href: "/career-studio-demo.mp4",
    linkLabel: "Watch the demo",
  },
];

export const Projects = ({ themeColor }: { themeColor?: string }) => {
  const sectionAccent = themeColor?.toLowerCase() === "#ffad6c" ? "#f97316" : themeColor;
  return (
    <section id="projects" className="py-32 px-6">
      <div className="max-w-5xl mx-auto">
        <div className="mb-20 text-right">
          <h2 className="text-4xl md:text-6xl font-bold tracking-tight mb-4 italic font-serif">Projects</h2>
          <div className="h-1 w-20 bg-orange-500 ml-auto" style={sectionAccent ? { backgroundColor: sectionAccent } : undefined} />
        </div>

        <div className="grid gap-6">
          {projects.map((project, idx) => (
            <motion.a
              key={project.name}
              href={project.href}
              target="_blank"
              rel="noreferrer"
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.08 }}
              className="group relative block rounded-2xl border border-white/10 bg-white/[0.02] p-7 md:p-9 transition-all hover:border-white/20 hover:bg-white/[0.04]"
            >
              <div className="flex items-start justify-between gap-6">
                <div>
                  <p className="mb-3 font-mono text-[11px] uppercase tracking-[.18em] text-orange-500" style={sectionAccent ? { color: sectionAccent } : undefined}>
                    Project {project.number}
                  </p>
                  <h3 className="text-2xl font-bold tracking-tight md:text-3xl">{project.name}</h3>
                  <p className="mt-2 text-sm text-white/60">{project.tagline}</p>
                </div>
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10 text-white/60 transition-all group-hover:border-orange-500/60 group-hover:text-white">
                  <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </span>
              </div>

              <p className="mt-5 max-w-2xl text-sm leading-relaxed text-white/45">{project.description}</p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                {project.tags.map((tag) => (
                  <span key={tag} className="rounded-md border border-white/10 bg-white/5 px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-white/55">
                    {tag}
                  </span>
                ))}
              </div>

              <p className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-orange-400" style={sectionAccent ? { color: sectionAccent } : undefined}>
                {project.linkLabel}
                <ArrowUpRight className="h-4 w-4" />
              </p>
            </motion.a>
          ))}
        </div>
      </div>
    </section>
  );
};
