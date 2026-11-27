import { motion, useReducedMotion } from "motion/react";
import { ArrowDown, MoveDownRight, MessageCircle } from "lucide-react";
import portrait from "@/utils/images/narendra-portrait.jpeg";

type FlightHeroProps = { light: number; onLightChange: (value: number) => void };

export function FlightHero({ light, onLightChange }: FlightHeroProps) {
  const reduceMotion = useReducedMotion();
  const words = ["data", "AI", "the web"];
  const glow = light < 50
    ? `radial-gradient(ellipse at 78% 45%, rgba(255, 153, 91, ${0.05 + (light / 50) * 0.08}), transparent 42%)`
    : `radial-gradient(ellipse at 78% 45%, rgba(100, 211, 202, ${0.05 + ((100 - light) / 50) * 0.08}), transparent 42%)`;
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
          <div className="flight-photo-frame relative overflow-hidden rounded-[220px_220px_30px_30px] border border-white/15 bg-[#191918] p-2">
            <img src={portrait} alt="Narendra in his home workspace" className="flight-photo h-full w-full rounded-[210px_210px_24px_24px] object-cover" />
            <div className="flight-photo-shade absolute inset-2 rounded-[210px_210px_24px_24px]" />
            <div className="absolute inset-x-5 bottom-6 flex items-end justify-between rounded-2xl border border-white/10 bg-[#0a0b0c]/65 p-4 backdrop-blur-xl sm:inset-x-7 sm:bottom-8">
              <div><span className="block font-mono text-[9px] uppercase tracking-[.2em] text-orange-200/75">Currently</span><span className="mt-1 block text-xs text-white/85">Data Engineer · Acuity Analytics</span></div>
              <span className="status-pulse mb-1" aria-label="Currently employed" />
            </div>
          </div>
          <div className="photo-bracket bracket-a"/><div className="photo-bracket bracket-b"/>
          <div className="flight-coordinate-badge absolute -bottom-7 right-0 rounded-full border border-white/12 bg-[#101214]/85 px-4 py-2.5 font-mono text-[9px] uppercase tracking-[.15em] text-white/55 backdrop-blur">India <span className="ml-2 text-orange-200">/ Open to collaboration</span></div>
        </motion.div>
      </div>

      <div className="light-control absolute bottom-20 left-6 z-20 w-[min(310px,calc(100%-3rem))] rounded-2xl border border-white/10 bg-black/35 px-4 py-3 backdrop-blur-xl md:bottom-12 md:left-12">
        <div className="mb-2 flex items-center justify-between font-mono text-[9px] uppercase tracking-[.15em] text-white/45"><label htmlFor="ambient-light">Shift the atmosphere</label><span>{light < 50 ? "EMBER" : "AURORA"}</span></div>
        <input id="ambient-light" aria-label="Shift the flythrough light from ember to aurora" type="range" min="0" max="100" value={light} onChange={(event) => onLightChange(Number(event.target.value))} className="ambient-slider w-full" />
        <div className="mt-1 flex justify-between font-mono text-[8px] uppercase tracking-[.13em] text-white/25"><span>Ember</span><span>Aurora</span></div>
      </div>
      <div className="absolute bottom-5 right-6 z-10 hidden font-mono text-[9px] tracking-[.18em] text-white/25 sm:block md:right-12">SCROLL POSITION / 00—04</div>
    </section>
  );
}
