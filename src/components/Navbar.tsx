import { motion } from "motion/react";

export const Navbar = () => {
  const navItems = [
    { name: "Home", href: "#home" },
    { name: "Skills", href: "#skills" },
    { name: "Experience", href: "#experience" },
    { name: "Contact", href: "#contact" },
  ];

  return (
    <motion.nav
      initial={{ y: -100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      className="site-nav fixed top-5 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-full border border-white/10 bg-black/55 backdrop-blur-xl"
      id="main-nav"
    >
      <ul className="flex items-center gap-5 sm:gap-8">
        {navItems.map((item) => (
          <li key={item.name}>
            <a
              href={item.href}
              className="text-[10px] sm:text-xs font-medium tracking-[.13em] uppercase text-white/70 hover:text-orange-300 transition-colors"
            >
              {item.name}
            </a>
          </li>
        ))}
      </ul>
    </motion.nav>
  );
};
