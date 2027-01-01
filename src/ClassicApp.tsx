import { lazy, Suspense, useEffect, useRef, useState } from "react";
import Lenis from "lenis";
import { motion, useReducedMotion, useScroll, useSpring } from "motion/react";
import { Navbar } from "./components/Navbar";
import { Hero } from "./components/Hero";
import { Skills } from "./components/Skills";
import { Experience } from "./components/Experience";
import { Contact } from "./components/Contact";
import { PortfolioGuide } from "./components/PortfolioGuide";
import { CursorCompanion } from "./components/CursorCompanion";
const Scene3D = lazy(() => import("./components/Scene3D").then((module) => ({ default: module.Scene3D })));

export function ClassicApp() {
  const containerRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const [sceneReady, setSceneReady] = useState(false);
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 100,
    damping: 30,
    restDelta: 0.001
  });

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    });

    let frameId = 0;
    function raf(time: number) {
      lenis.raf(time);
      frameId = requestAnimationFrame(raf);
    }

    requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(frameId);
      lenis.destroy();
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) return;
    const timer = window.setTimeout(() => setSceneReady(true), 900);
    return () => window.clearTimeout(timer);
  }, [reduceMotion]);

  return (
    <div ref={containerRef} className="relative min-h-screen overflow-x-hidden bg-[#050505] text-white selection:bg-orange-500 selection:text-white">
      {/* 3D Background Scene */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        {sceneReady && !reduceMotion && <Suspense fallback={null}><Scene3D /></Suspense>}
      </div>

      <motion.div
        className="fixed top-0 left-0 right-0 h-1 bg-orange-500 origin-left z-50"
        style={{ scaleX }}
      />

      <Navbar />
      
      <main className="relative z-10">
        <Hero />
        <Skills />
        <Experience />
        <Contact />
      </main>

      <footer className="relative z-10 py-10 border-t border-white/10 text-center text-white/40 text-sm">
        <p>© {new Date().getFullYear()} Narendra. Built with Passion & Caffeine.</p>
      </footer>
      <PortfolioGuide />
      <CursorCompanion />
    </div>
  );
}
