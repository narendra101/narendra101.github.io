import { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "motion/react";

type Splash = { id: number; x: number; y: number };

/** A desktop-only cursor companion: soft eye tracking, magnetic hover feedback and liquid click droplets. */
export function CursorCompanion() {
  const reduced = useReducedMotion();
  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const springX = useSpring(x, { stiffness: 620, damping: 38, mass: .24 });
  const springY = useSpring(y, { stiffness: 620, damping: 38, mass: .24 });
  const [active, setActive] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [gaze, setGaze] = useState({ x: 0, y: 0 });
  const [splashes, setSplashes] = useState<Splash[]>([]);
  const previous = useRef({ x: 0, y: 0 });
  const serial = useRef(0);

  useEffect(() => {
    if (reduced || !window.matchMedia("(pointer: fine)").matches) return;
    let lastMove = 0;
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      x.set(event.clientX); y.set(event.clientY); setActive(true);
      const dx = event.clientX - window.innerWidth / 2;
      const dy = event.clientY - 74;
      previous.current = { x: event.clientX, y: event.clientY };
      const now = performance.now();
      if (now - lastMove > 24) { setGaze({ x: Math.max(-1, Math.min(1, dx / (window.innerWidth * .32))), y: Math.max(-1, Math.min(1, dy / (window.innerHeight * .28))) }); lastMove = now; }
      const target = event.target instanceof Element ? event.target.closest("a,button,[role=button],input,textarea,select,label") : null;
      setHovering(Boolean(target));
    };
    const leave = () => { setActive(false); setHovering(false); };
    const click = (event: MouseEvent) => {
      const id = ++serial.current;
      setSplashes((items) => [...items.slice(-4), { id, x: event.clientX, y: event.clientY }]);
      window.setTimeout(() => setSplashes((items) => items.filter((item) => item.id !== id)), 760);
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", click, { passive: true });
    window.addEventListener("blur", leave);
    document.addEventListener("pointerleave", leave);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", click);
      window.removeEventListener("blur", leave);
      document.removeEventListener("pointerleave", leave);
    };
  }, [reduced, x, y]);

  if (reduced) return null;
  return <>
    <div className="cursor-eyes-fixed" aria-hidden="true"><i className="cursor-eye"><span className="cursor-eye-pupil" style={{ transform: `translate3d(${gaze.x * 4}px, ${gaze.y * 4}px, 0)` }}/></i><i className="cursor-eye"><span className="cursor-eye-pupil" style={{ transform: `translate3d(${gaze.x * 4}px, ${gaze.y * 4}px, 0)` }}/></i></div>
    <motion.div className={`cursor-buddy ${active ? "is-active" : ""} ${hovering ? "is-hovering" : ""}`} style={{ x: springX, y: springY }} aria-hidden="true"><span className="cursor-core" /></motion.div>
    <div className="cursor-splash-layer" aria-hidden="true">{splashes.map((drop) => <span key={drop.id} className="cursor-splash" style={{ left: drop.x, top: drop.y }}><i/><i/><i/><i/><i/><i/></span>)}</div>
  </>;
}
