import { useEffect, useRef, useState, type CSSProperties } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowDown, Check, MoveDownRight, MessageCircle, Palette, X } from "lucide-react";
import portrait from "@/utils/images/narendra-portrait.jpeg";

type FlightHeroProps = { themeColor: string; onThemeChange: (value: string) => void };

const themeSwatches = [
  { name: "Apricot", value: "#ffad6c" },
  { name: "Lagoon", value: "#75d8cb" },
  { name: "Orchid", value: "#bda0ff" },
  { name: "Coral", value: "#ff7f91" },
];

export function FlightHero({ themeColor, onThemeChange }: FlightHeroProps) {
  const reduceMotion = useReducedMotion();
  const [themeOpen, setThemeOpen] = useState(false);
  const themePickerRef = useRef<HTMLDivElement>(null);
  const words = ["data", "AI", "the web"];
  const glow = `radial-gradient(ellipse at 78% 45%, color-mix(in srgb, ${themeColor} 17%, transparent), transparent 42%)`;
  useEffect(() => {
    if (!themeOpen) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !themePickerRef.current?.contains(event.target)) setThemeOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setThemeOpen(false); };
    document.addEventListener("pointerdown", closeOnOutside);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [themeOpen]);
  return (
    <section id="home" className="flight-hero relative flex min-h-[980px] items-center overflow-hidden px-6 pb-28 pt-32 md:min-h-screen md:px-12 md:pt-28">
      <div className="flight-grid pointer-events-none absolute inset-0" />
      <div className="flight-glow pointer-events-none absolute inset-0" style={{ background: glow }} />
      <div className="relative mx-auto grid w-full max-w-[1440px] items-center gap-10 lg:grid-cols-[1.08fr_.72fr]">
        <div className="relative z-10 pb-4 lg:pb-20">
          <motion.div initial={{ opacity: 0, x: -18 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: .7 }} className="mb-8 flex items-center gap-3">
            <span className="flight-led" />
            <span className="font-mono text-[10px] uppercase tracking-[.22em] text-white/55">Data engineer · Full-stack · AI</span>
          </motion.div>
          <motion.h1 initial={reduceMotion ? false : "hidden"} animate="show" className="flight-title max-w-5xl text-balance font-semibold tracking-[-.075em]">
            <motion.span variants={{ hidden: { opacity: 0, y: 35 }, show: { opacity: 1, y: 0, transition: { duration: .8 } } }} className="block">I make</motion.span>
            <motion.span variants={{ hidden: { opacity: 0, y: 35 }, show: { opacity: 1, y: 0, transition: { duration: .8, delay: .1 } } }} className="block"><span className="flight-italic">{words[0]}</span> make sense.</motion.span>
            <motion.span variants={{ hidden: { opacity: 0, y: 35 }, show: { opacity: 1, y: 0, transition: { duration: .8, delay: .2 } } }} className="block text-white/35">I make <span className="flight-gradient">{words[1]}</span> useful.</motion.span>
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .55, duration: .7 }} className="mt-8 max-w-[610px] text-base leading-relaxed text-white/60 md:text-lg">
            I’m Narendra Anyam — I turn data, AI and ambitious product ideas into thoughtful systems people can use in the real world.
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .72 }} className="mt-9 flex flex-wrap items-center gap-4">
            <a href="#experience" className="flight-button inline-flex items-center gap-3 rounded-full px-6 py-4 text-sm font-semibold text-[#111315]">Enter the experience <MoveDownRight className="h-4 w-4" /></a>
            <button type="button" onClick={() => window.dispatchEvent(new Event("portfolio-guide:open"))} className="inline-flex items-center gap-2 rounded-full border border-white/15 px-6 py-4 text-sm text-white/75 transition hover:border-white/35 hover:text-white"><MessageCircle className="h-4 w-4" /> Meet my guide</button>
          </motion.div>
          <div className="mt-16 hidden items-center gap-4 font-mono text-[9px] uppercase tracking-[.18em] text-white/30 sm:flex">
            <span>Scroll to fly through</span><span className="h-px w-14 bg-white/20"/><ArrowDown className="h-3 w-3 text-orange-200"/>
          </div>
        </div>

        <motion.div initial={{ opacity: 0, scale: .97, x: 26 }} animate={{ opacity: 1, scale: 1, x: 0 }} transition={{ duration: 1, delay: .2 }} className="flight-portrait-scene relative z-10 mx-auto w-full max-w-[440px] lg:mb-8 lg:ml-auto">
          <div className="portrait-coordinate absolute -left-5 top-16 hidden font-mono text-[9px] leading-5 tracking-[.14em] text-white/35 sm:block">PROFILE<br/>NA — 01</div>
          <div className="flight-photo-frame relative overflow-hidden rounded-full border border-white/25 bg-gradient-to-br from-orange-200/20 via-white/10 to-teal-200/20 p-2">
            <img src={portrait} alt="Narendra in his home workspace" className="flight-photo h-full w-full rounded-full object-cover" />
          </div>
          <div className="photo-bracket bracket-a"/><div className="photo-bracket bracket-b"/>
          <div className="flight-coordinate-badge absolute -bottom-7 right-0 rounded-full border border-white/12 bg-[#101214]/85 px-4 py-2.5 font-mono text-[9px] uppercase tracking-[.15em] text-white/55 backdrop-blur">India <span className="ml-2 text-orange-200">/ Open to collaboration</span></div>
        </motion.div>
      </div>

      <div ref={themePickerRef} className="theme-picker fixed bottom-5 left-5 z-[65] md:bottom-7 md:left-7">
        <AnimatePresence>
          {themeOpen && <motion.div initial={{ opacity: 0, y: 12, scale: .96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: .97 }} transition={{ duration: .2 }} className="theme-panel mb-3 w-[min(290px,calc(100vw-2.5rem))] rounded-[23px] border border-white/12 bg-[#101416]/95 p-4 shadow-2xl shadow-black/50 backdrop-blur-2xl">
            <div className="mb-4 flex items-start justify-between"><div><p className="font-mono text-[9px] uppercase tracking-[.18em] text-white/45">Atmosphere lab · 01</p><h2 className="mt-1 text-sm font-semibold text-white">Choose your color</h2></div><button type="button" onClick={() => setThemeOpen(false)} aria-label="Close theme picker" className="rounded-full p-1.5 text-white/45 transition hover:bg-white/10 hover:text-white"><X size={15}/></button></div>
            <div className="mb-4 flex items-center gap-3 rounded-2xl border border-white/[.08] bg-white/[.035] p-3"><span className="theme-preview-orb" style={{ backgroundColor: themeColor }} /><div className="min-w-0 flex-1"><span className="block text-[11px] font-medium text-white/80">Live atmosphere</span><span className="mt-1 block font-mono text-[9px] uppercase tracking-[.12em] text-white/35">{themeColor}</span></div><label className="theme-picker-wheel" style={{ backgroundColor: themeColor }} title="Choose a custom color"><input id="theme-color" aria-label="Choose custom theme color" type="color" value={themeColor} onChange={(event) => onThemeChange(event.target.value)} /></label></div>
            <div className="grid grid-cols-4 gap-2" role="group" aria-label="Theme color presets">{themeSwatches.map((swatch) => <button key={swatch.value} type="button" aria-label={`${swatch.name} theme`} aria-pressed={themeColor.toLowerCase() === swatch.value} onClick={() => onThemeChange(swatch.value)} className={`theme-swatch ${themeColor.toLowerCase() === swatch.value ? "is-selected" : ""}`}><span style={{ backgroundColor: swatch.value }}>{themeColor.toLowerCase() === swatch.value && <Check size={13}/>}</span><small>{swatch.name}</small></button>)}</div>
          </motion.div>}
        </AnimatePresence>
        <motion.button type="button" onClick={() => setThemeOpen((open) => !open)} whileHover={{ y: -2 }} whileTap={{ scale: .96 }} aria-label={themeOpen ? "Close theme picker" : "Open theme picker"} aria-expanded={themeOpen} className="theme-launcher flex items-center gap-2.5 rounded-full border border-white/15 bg-[#111517]/90 px-3 py-2.5 text-white shadow-xl shadow-black/35 backdrop-blur-xl"><span className="theme-launcher-orb" style={{ "--theme-color": themeColor } as CSSProperties}><Palette size={16}/></span><span className="theme-launcher-label text-left"><b className="block text-[10px] font-semibold">Theme</b><small className="block font-mono text-[8px] uppercase tracking-[.12em] text-white/40">Change color</small></span></motion.button>
      </div>
      <div className="absolute bottom-5 right-6 z-10 hidden font-mono text-[9px] tracking-[.18em] text-white/25 sm:block md:right-12">SCROLL POSITION / 00—04</div>
    </section>
  );
}
