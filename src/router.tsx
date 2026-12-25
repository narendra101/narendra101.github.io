import { useEffect, useState } from "react";
import type { AnchorHTMLAttributes, MouseEvent } from "react";

const NAVIGATE_EVENT = "app:navigate";

export function currentPath(): string {
  const path = window.location.pathname.replace(/\/+$/, "");
  return path || "/";
}

export function navigate(to: string) {
  const here = window.location.pathname + window.location.search + window.location.hash;
  if (to === here) return;
  window.history.pushState({}, "", to);
  window.dispatchEvent(new Event(NAVIGATE_EVENT));
  window.requestAnimationFrame(() => window.scrollTo(0, 0));
}

export function usePath(): string {
  const [path, setPath] = useState(currentPath);
  useEffect(() => {
    const update = () => setPath(currentPath());
    window.addEventListener("popstate", update);
    window.addEventListener(NAVIGATE_EVENT, update);
    return () => {
      window.removeEventListener("popstate", update);
      window.removeEventListener(NAVIGATE_EVENT, update);
    };
  }, []);
  return path;
}

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

export function Link({ href, onClick, ...rest }: LinkProps) {
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (rest.target && rest.target !== "_self") return;
    if (href.includes("#") || /^[a-z]+:/i.test(href)) return;
    event.preventDefault();
    navigate(href);
  };
  return <a href={href} {...rest} onClick={handleClick} />;
}
