import { useEffect, useRef } from "react";

/**
 * A new page slides up into place, as a screen does in an app, so the jump
 * from one page to the next reads as moving forward. Back keeps it still.
 */
export const usePageEnter = (pathname: string) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const main = ref.current;
    if (
      !main?.animate ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const motion = main.animate(
      [
        { opacity: 0, transform: "translateY(12px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 260, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
    );
    return () => motion.cancel();
  }, [pathname]);
  return ref;
};
