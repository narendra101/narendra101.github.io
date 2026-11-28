import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowDown, ArrowUpRight, Bot, X } from "lucide-react";

const prompts = ["What does Narendra do?", "Tell me about his experience", "What is his tech stack?", "How can I contact him?"];
const answers = [
  { text: "Narendra is a data engineer and full-stack builder who makes data platforms and applied AI useful in real products.", href: "#about", label: "A little more about him" },
  { text: "He currently works as a Data Engineer at Acuity Analytics, connecting data systems to the decisions and products they support.", href: "#experience", label: "See the journey" },
  { text: "His work spans data engineering, applied AI and full-stack development. The skills section has the technologies and tools he uses.", href: "#skills", label: "Explore capabilities" },
  { text: "The quickest route is email. Narendra is open to thoughtful collaborations and product conversations.", href: "#contact", label: "Get in touch" },
];

export function PortfolioGuide() {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const guideRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handler = () => setOpen(true);
    window.addEventListener("portfolio-guide:open", handler);
    return () => window.removeEventListener("portfolio-guide:open", handler);
  }, []);
  useEffect(() => {
    if (!open) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !guideRef.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", closeOnOutside);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);
  return <div ref={guideRef} className="portfolio-guide fixed bottom-5 right-5 z-[70] sm:bottom-7 sm:right-7">
    <AnimatePresence>
      {open && <motion.aside initial={{ opacity: 0, y: 18, scale: .96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: .97 }} transition={{ duration: .22 }} role="dialog" aria-label="Bingo portfolio guide" className="guide-panel mb-3 w-[min(365px,calc(100vw-2.5rem))] overflow-hidden rounded-[25px] border border-white/12 bg-[#101416]/95 shadow-2xl shadow-black/50 backdrop-blur-2xl">
        <header className="flex items-center justify-between border-b border-white/10 px-5 py-4"><div className="flex items-center gap-3"><span className="guide-bot-icon"><Bot size={18}/></span><div><p className="text-sm font-semibold text-white">Bingo</p><p className="font-mono text-[9px] uppercase tracking-[.13em] text-emerald-200/60">Narendra’s guide · ready</p></div></div><button onClick={() => setOpen(false)} aria-label="Close guide" className="rounded-full p-2 text-white/45 transition hover:bg-white/10 hover:text-white"><X size={16}/></button></header>
        <div className="p-5"><p className="mb-4 text-sm leading-relaxed text-white/65">Hey, I can point you to the right part of Narendra’s story. What would you like to know?</p><div className="grid gap-2">{prompts.map((prompt, i) => <button key={prompt} onClick={() => setSelected(i)} aria-pressed={selected === i} className={`guide-prompt rounded-xl border px-3.5 py-3 text-left text-xs transition ${selected === i ? "border-orange-200/40 bg-orange-200/[.08] text-orange-100" : "border-white/[.08] bg-white/[.025] text-white/65 hover:border-white/20 hover:text-white"}`}>{prompt}</button>)}</div>
          {selected !== null && <motion.div key={selected} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 rounded-2xl border border-white/10 bg-white/[.04] p-4"><p className="text-[11px] leading-relaxed text-white/70">{answers[selected].text}</p><a href={answers[selected].href} onClick={() => setOpen(false)} className="mt-3 inline-flex items-center gap-2 text-[10px] font-mono uppercase tracking-[.1em] text-orange-200">{answers[selected].label}<ArrowUpRight size={12}/></a></motion.div>}
        </div>
      </motion.aside>}
    </AnimatePresence>
    <motion.button onClick={() => setOpen((value) => !value)} whileHover={{ y: -3 }} whileTap={{ scale: .96 }} aria-expanded={open} aria-label={open ? "Close Bingo guide" : "Open Bingo guide"} className="guide-launcher ml-auto flex items-center gap-3 rounded-full border border-orange-100/30 bg-[#141719]/90 px-4 py-3 text-white shadow-xl shadow-black/40 backdrop-blur-xl"><span className="guide-orbit"><Bot size={17}/></span><span className="text-left"><span className="block text-xs font-semibold">Bingo</span><span className="block font-mono text-[8px] uppercase tracking-[.12em] text-white/45">Your portfolio sidekick</span></span><ArrowDown size={13} className={`text-orange-200 transition-transform ${open ? "rotate-180" : ""}`}/></motion.button>
  </div>;
}
