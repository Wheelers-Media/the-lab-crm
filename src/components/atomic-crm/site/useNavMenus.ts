import { type PointerEvent, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";

const OPEN_DELAY_MS = 90;
const CLOSE_DELAY_MS = 180;

/**
 * Which drop-down is open. A mouse opens them by resting on one, a tap or
 * Enter by pressing it; Escape, leaving, or going to a page closes it. The
 * short delays stop menus flashing as the pointer crosses the bar.
 */
export const useNavMenus = () => {
  const { pathname } = useLocation();
  const [open, setOpen] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const openedByHover = useRef(false);

  useEffect(() => setOpen(null), [pathname]);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(null);
      document.getElementById(`nav-${open}`)?.focus();
    };
    const onPress = (event: Event) => {
      const target = event.target as Element | null;
      if (!target?.closest("[data-nav-menu]")) setOpen(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPress);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPress);
    };
  }, [open]);

  const later = (next: string | null, delay: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      openedByHover.current = next !== null;
      setOpen(next);
    }, delay);
  };

  return {
    open,
    close: () => setOpen(null),
    menu: (id: string) => ({
      isOpen: open === id,
      onToggle: () => {
        clearTimeout(timer.current);
        // A click on a menu the mouse has just opened keeps it open
        const keep = openedByHover.current && open === id;
        openedByHover.current = false;
        setOpen(open === id && !keep ? null : id);
      },
      onPointerEnter: (event: PointerEvent) => {
        if (event.pointerType === "mouse")
          later(id, open && open !== id ? 0 : OPEN_DELAY_MS);
      },
      onPointerLeave: (event: PointerEvent) => {
        if (event.pointerType === "mouse") later(null, CLOSE_DELAY_MS);
      },
    }),
  };
};

export type MenuState = ReturnType<ReturnType<typeof useNavMenus>["menu"]>;
