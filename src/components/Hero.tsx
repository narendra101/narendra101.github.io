import { motion, useReducedMotion } from "motion/react";
import { ArrowDown, ArrowUpRight, MoveUpRight } from "lucide-react";
import portrait from "@/utils/images/narendra-portrait.jpeg";

const rise = {
  hidden: { opacity: 0, y: 28 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] as const } },
};

export const Hero = () => {
  const reduceMotion = useReducedMotion();
  return (
    <section id="home" className="hero relative min-h-screen overflow-hidden px-6 pb-16 pt-32 md:px-12">
      <div className="hero-grid pointer-events-none absolute inset-0" />
      <div className="hero-orbit orbit-one pointer-events-none absolute" />
      <div className="hero-orbit orbit-two pointer-events-none absolute" />
      <div className="relative mx-auto grid min-h-[calc(100vh-11rem)] max-w-[1400px] items-center gap-8 lg:grid-cols-[1.1fr_.9fr]">
        <div className="relative z-10 max-w-4xl">
          <motion.div initial="hidden" animate="visible" variants={rise} className="mb-8 flex items-center gap-3">
            <span className="live-dot" />
            <span className="font-mono text-xs uppercase tracking-[.22em] text-white/55">AI / Data / Full-stack · India</span>
          </motion.div>
          <motion.h1 initial="hidden" animate="visible" variants={rise} transition={{ delay: .08 }} className="hero-title mb-8 font-semibold tracking-[-.075em]">
            I build <span className="text-orange-400">intelligent</span><br className="hidden sm:block" /> things for the web<span className="text-orange-400">.</span>
          </motion.h1>
          <motion.p initial="hidden" animate="visible" variants={rise} transition={{ delay: .17 }} className="max-w-xl text-lg leading-relaxed text-white/60 md:text-xl">
            I’m Narendra, a data engineer and full-stack developer turning complex ideas into useful, considered digital experiences.
          </motion.p>
          <motion.div initial="hidden" animate="visible" variants={rise} transition={{ delay: .26 }} className="mt-10 flex flex-wrap items-center gap-4">
            <motion.a whileHover={{ y: -3 }} whileTap={{ scale: .97 }} href="#work" className="hero-cta group inline-flex items-center gap-3 rounded-full bg-orange-400 px-7 py-4 font-semibold text-black">
              Explore selected work <MoveUpRight className="h-4 w-4 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
            </motion.a>
            <a href="mailto:narendra11470@gmail.com" className="rounded-full border border-white/15 px-7 py-4 text-sm text-white/75 transition hover:border-white/40 hover:text-white">Let’s talk <ArrowUpRight className="ml-1 inline h-4 w-4" /></a>
          </motion.div>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .7 }} className="mt-14 flex items-center gap-5 font-mono text-[10px] uppercase tracking-[.2em] text-white/35">
            <span>Scroll to explore</span><span className="h-px w-16 bg-orange-400/60" /><ArrowDown className="h-3 w-3 animate-bounce text-orange-300" />
          </motion.div>
        </div>

        <motion.div initial={{ opacity: 0, scale: .94, x: 22 }} animate={{ opacity: 1, scale: 1, x: 0 }} transition={{ duration: 1.1, delay: .2, ease: [0.22, 1, 0.36, 1] }} className="portrait-wrap relative mx-auto w-full max-w-[520px] lg:ml-auto">
          <div className="portrait-frame relative overflow-hidden rounded-full border border-white/20">
            <img src={portrait} alt="Narendra in his home workspace" className="portrait-image h-full w-full object-cover" />
            <div className="portrait-vignette absolute inset-0" />
            <motion.div animate={reduceMotion ? undefined : { y: [0, -9, 0] }} transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }} className="portrait-note absolute bottom-6 left-5 rounded-2xl border border-white/15 bg-black/55 px-4 py-3 backdrop-blur-xl sm:bottom-9 sm:left-8">
              <span className="mb-1 block font-mono text-[9px] uppercase tracking-[.2em] text-orange-300">Currently</span>
              <span className="text-xs text-white/85">Building with data & AI</span>
            </motion.div>
            <div className="portrait-index absolute right-5 top-7 font-mono text-[10px] tracking-[.24em] text-white/60">NA — 01</div>
          </div>
          <div aria-hidden="true" className="portrait-ring absolute -inset-4 rounded-[50%_50%_34px_34px]" />
          <div className="absolute -bottom-4 right-1 rounded-full border border-orange-300/30 bg-[#11100f] px-4 py-2 font-mono text-[10px] uppercase tracking-[.18em] text-orange-200 sm:right-5">Curiosity → craft</div>
        </motion.div>
      </div>
      <div className="absolute bottom-5 left-6 font-mono text-[9px] tracking-[.18em] text-white/25 md:left-12">PORTFOLIO / 2026</div>
      <div className="absolute bottom-5 right-6 font-mono text-[9px] tracking-[.18em] text-white/25 md:right-12">SCROLL TO BEGIN</div>
    </section>
  );
};
