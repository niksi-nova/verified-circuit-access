import { useEffect } from "react";

/** Sets --header-h on <html> to the live height of the site header, via
 * ResizeObserver (the header wraps onto two lines at narrow widths and
 * when the language switches to longer Kannada labels). Scoped to
 * callers that need an exact "fits below the header" viewport height —
 * normal pages don't need this and keep ordinary document scroll. */
export function useHeaderHeight(): void {
  useEffect(() => {
    const header = document.querySelector("header");
    if (!header) return undefined;
    const root = document.documentElement;
    const set = () => root.style.setProperty("--header-h", `${header.getBoundingClientRect().height}px`);
    set();
    const observer = new ResizeObserver(set);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);
}
