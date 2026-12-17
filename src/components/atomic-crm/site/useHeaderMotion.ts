import { type RefObject, useEffect } from "react";

const NEAR_TOP_PX = 120;
const DIRECTION_PX = 6;

/**
 * The website header's behaviour (chrome.js): its height is published as
 * --site-header-h so sticky bars and scroll targets land under it, and on a
 * phone it slides away on the way down and returns on the way up.
 */
export const useHeaderMotion = (
  ref: RefObject<HTMLElement | null>,
  pinned: boolean,
) => {
  useEffect(() => {
    const header = ref.current;
    if (!header) return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() => {
      const bar = header.querySelector<HTMLElement>(".site-drawer");
      const drawer = bar && !bar.hidden ? bar.offsetHeight : 0;
      root.style.setProperty(
        "--site-header-h",
        `${header.offsetHeight - drawer}px`,
      );
    });
    observer.observe(header);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--site-header-h");
    };
  }, [ref]);

  useEffect(() => {
    const header = ref.current;
    if (!header) return;
    if (pinned) {
      header.classList.remove("is-away");
      return;
    }
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const delta = y - last;
      if (y < NEAR_TOP_PX) header.classList.remove("is-away");
      else if (delta > DIRECTION_PX) header.classList.add("is-away");
      else if (delta < -DIRECTION_PX) header.classList.remove("is-away");
      else return;
      last = y;
    };
    const onFocus = () => header.classList.remove("is-away");
    window.addEventListener("scroll", onScroll, { passive: true });
    header.addEventListener("focusin", onFocus);
    return () => {
      window.removeEventListener("scroll", onScroll);
      header.removeEventListener("focusin", onFocus);
    };
  }, [ref, pinned]);
};
