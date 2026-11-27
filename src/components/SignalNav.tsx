import { motion } from "motion/react";
import { Menu } from "lucide-react";

const items = [
  ["Journey", "#experience"],
  ["Stack", "#skills"],
  ["About", "#about"],
  ["Contact", "#contact"],
];

export function SignalNav() {
  return (
    <motion.header initial={{ y: -24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: .7 }} className="signal-nav fixed inset-x-0 top-0 z-50 px-5 py-4 md:px-10">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between rounded-full border border-white/10 bg-[#0b0d0f]/80 px-5 py-3 shadow-2xl shadow-black/30 backdrop-blur-xl md:px-7">
        <a href="#home" className="flex items-center gap-2 text-sm font-bold tracking-tight text-white"><span className="signal-logo">N</span><span>NARENDRA<span className="text-orange-300">/</span>ANYAM</span></a>
        <nav aria-label="Main navigation" className="hidden items-center gap-7 md:flex">
          {items.map(([label, href]) => <a key={href} href={href} className="text-[11px] font-mono uppercase tracking-[.15em] text-white/55 transition hover:text-orange-200">{label}</a>)}
        </nav>
        <div className="flex items-center gap-3">
          <a href="#contact" className="inline-flex items-center rounded-full bg-orange-300 px-4 py-2.5 text-xs font-semibold text-[#101113] transition hover:bg-orange-200"><span className="md:hidden"><Menu className="h-4 w-4" /></span><span className="hidden md:inline">Let’s talk</span></a>
        </div>
      </div>
    </motion.header>
  );
}
