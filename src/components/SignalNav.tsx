import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Menu, X } from "lucide-react";
import { Link, navigate, usePath } from "../router";

const items = [
  ["Journey", "#experience"],
  ["Projects", "#projects"],
  ["Stack", "#skills"],
  ["About", "#about"],
  ["Contact", "#contact"],
  ["Tools", "/tools"],
];

export function SignalNav() {
  const [menuOpen, setMenuOpen] = useState(false);
  const path = usePath();
  const resolve = (href: string) => (href.startsWith("#") ? (path === "/" ? href : `/${href}`) : href);
  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setMenuOpen(false); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);
  return (
    <motion.header initial={{ y: -24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: .7 }} className="signal-nav fixed inset-x-0 top-0 z-50 px-5 py-4 md:px-10">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between rounded-full border border-white/10 bg-[#0b0d0f]/80 px-5 py-3 shadow-2xl shadow-black/30 backdrop-blur-xl md:px-7">
        <Link href={path === "/" ? "#home" : "/"} className="flex items-center gap-2 text-sm font-bold tracking-tight text-white"><span className="signal-logo">N</span><span>NARENDRA<span className="text-orange-300">/</span>ANYAM</span></Link>
        <nav aria-label="Main navigation" className="hidden items-center gap-7 md:flex">
          {items.map(([label, href]) => <Link key={href} href={resolve(href)} className="text-[11px] font-mono uppercase tracking-[.15em] text-white/55 transition hover:text-orange-200">{label}</Link>)}
        </nav>
        <div className="flex items-center gap-3">
          <Link href={path === "/" ? "#contact" : "/#contact"} className="hidden rounded-full bg-orange-300 px-4 py-2.5 text-xs font-semibold text-[#101113] transition hover:bg-orange-200 md:inline-flex">Let’s talk</Link>
          <button type="button" className="mobile-nav-toggle inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/12 text-white transition hover:border-orange-200/50 hover:text-orange-100 md:hidden" onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"} aria-expanded={menuOpen} aria-controls="mobile-navigation">{menuOpen ? <X className="h-4 w-4"/> : <Menu className="h-4 w-4"/>}</button>
        </div>
      </div>
      <AnimatePresence>
        {menuOpen && <motion.nav id="mobile-navigation" aria-label="Mobile navigation" initial={{ opacity: 0, y: -8, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: .98 }} transition={{ duration: .18 }} className="mobile-nav-menu mx-auto mt-3 max-w-[1440px] overflow-hidden rounded-[24px] border border-white/10 bg-[#101416]/95 p-2 shadow-2xl shadow-black/40 backdrop-blur-2xl md:hidden">
          {items.map(([label, href], index) => <motion.a key={href} href={resolve(href)} onClick={(event) => { setMenuOpen(false); const target = resolve(href); if (!target.includes("#")) { event.preventDefault(); navigate(target); } }} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: index * .035 }} className="flex items-center justify-between rounded-2xl px-4 py-3.5 font-mono text-[11px] uppercase tracking-[.14em] text-white/70 transition hover:bg-white/[.06] hover:text-orange-100"><span>{label}</span><span className="text-orange-200/45">0{index + 1}</span></motion.a>)}
        </motion.nav>}
      </AnimatePresence>
    </motion.header>
  );
}
