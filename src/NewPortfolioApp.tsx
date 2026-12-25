import { lazy, Suspense, useEffect, useState } from "react";
import type { CSSProperties } from "react";
import Lenis from "lenis";
import { motion, useReducedMotion, useScroll, useSpring } from "motion/react";
import { SignalNav } from "./components/SignalNav";
import { FlightHero } from "./components/FlightHero";
import { Experience } from "./components/Experience";
import { Skills } from "./components/Skills";
import { Projects } from "./components/Projects";
import { Tools } from "./components/tools/Tools";
import { Contact } from "./components/Contact";
import { PortfolioGuide } from "./components/PortfolioGuide";
import { CursorCompanion } from "./components/CursorCompanion";

const FlythroughScene = lazy(() => import("./components/FlythroughScene").then((module) => ({ default: module.FlythroughScene })));

export function NewPortfolioApp() {
  const reduceMotion = useReducedMotion();
  const [sceneReady, setSceneReady] = useState(false);
  const [themeColor, setThemeColor] = useState("#ffad6c");
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 90, damping: 26, restDelta: .001 });
  const defaultSectionAccent = themeColor.toLowerCase() === "#ffad6c" ? "#f97316" : themeColor;
  const themeStyle = { "--theme-accent": themeColor, "--theme-accent-strong": defaultSectionAccent } as CSSProperties;

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ duration: 1.2, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
    let frame = 0;
    const raf = (time: number) => { lenis.raf(time); frame = requestAnimationFrame(raf); };
    frame = requestAnimationFrame(raf);
    return () => { cancelAnimationFrame(frame); lenis.destroy(); };
  }, []);

  useEffect(() => {
    if (reduceMotion) return;
    const timer = window.setTimeout(() => setSceneReady(true), 650);
    return () => window.clearTimeout(timer);
  }, [reduceMotion]);

  return (
    <div className="flight-portfolio relative min-h-screen overflow-x-clip bg-[#080b0e] text-white selection:bg-orange-300 selection:text-[#101214]" style={themeStyle}>
      <div className="flight-background fixed inset-0 z-0 pointer-events-none" aria-hidden="true">
        {sceneReady && !reduceMotion && <Suspense fallback={null}><FlythroughScene tint={themeColor} /></Suspense>}
        <div className="flight-background-shade absolute inset-0" />
      </div>
      <motion.div className="flight-progress fixed inset-x-0 top-0 z-[60] h-[2px] origin-left" style={{ scaleX: progress }} />
      <SignalNav />
      <main className="relative z-10">
        <FlightHero themeColor={themeColor} onThemeChange={setThemeColor} />
        <section id="about" className="flight-manifest px-6 py-24 md:px-12 md:py-32">
          <div className="mx-auto grid max-w-[1180px] gap-8 border-y border-white/10 py-10 md:grid-cols-[.35fr_1fr] md:py-14">
            <p className="flight-kicker pt-2">The short version / 001</p>
            <div><h2 className="max-w-5xl text-3xl font-medium leading-tight tracking-[-.045em] text-white/90 md:text-5xl">I work across <span className="flight-italic">data platforms</span>, applied AI and full-stack products — connecting the parts so the whole thing feels effortless.</h2><p className="mt-6 max-w-2xl text-sm leading-relaxed text-white/50">From the first model and pipeline to the last interaction, I like making complicated systems easier to trust, understand and use.</p></div>
          </div>
        </section>
        <div className="flight-content-section"><Experience themeColor={themeColor} /></div>
        <section className="flight-quote px-6 py-24 md:px-12 md:py-32"><div className="mx-auto max-w-[1180px]"><p className="flight-kicker mb-7">How I like to build / 002</p><p className="flight-quote-text max-w-6xl">Make the hard parts <span>quiet.</span> Make the useful parts <em>feel inevitable.</em></p></div></section>
        <div className="flight-content-section"><Projects themeColor={themeColor} /></div>
        <div className="flight-content-section"><Skills themeColor={themeColor} /></div>
        <div className="flight-content-section"><Contact /></div>
        <div className="flight-content-section"><Tools themeColor={themeColor} /></div>
      </main>
      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 px-6 py-7 text-[10px] font-mono uppercase tracking-[.13em] text-white/30 md:px-12">
        <span>© {new Date().getFullYear()} Narendra Anyam · Built in a flow state.</span>
      </footer>
      <PortfolioGuide />
      <CursorCompanion />
    </div>
  );
}
