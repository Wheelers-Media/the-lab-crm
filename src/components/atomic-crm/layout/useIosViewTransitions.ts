import { useContext, useEffect } from "react";
import { UNSAFE_DataRouterContext } from "react-router";

import { transitionBetween } from "./usePageTransition";

type NavDirection = "push" | "pop" | "tab" | "swipe";

/** Tell the stylesheet which way the next page change goes. */
export const setNavDirection = (direction: NavDirection) => {
  document.documentElement.dataset.navDir = direction;
};

const targetPath = (to: unknown, from: string): string | null => {
  if (typeof to === "string") {
    const path = to.split(/[?#]/)[0];
    if (path === "") return from;
    if (path.startsWith("/")) return path;
    return new URL(path, `https://x${from.endsWith("/") ? from : `${from}/`}`)
      .pathname;
  }
  if (to && typeof to === "object" && "pathname" in to) {
    const { pathname } = to as { pathname?: string };
    return pathname ?? from;
  }
  return null;
};

/**
 * Real iOS page changes on the phone: the old page stays on screen and
 * slides left (dimmed) while the new one comes in from the right; Back does
 * the reverse; tabs cross-fade. Built on the browser's View Transitions,
 * which React Router drives, so every link and navigate() gets it without
 * touching each call. Where the browser has no View Transitions the CSS
 * entrance in usePageTransition stays as the fallback.
 */
export const useIosViewTransitions = () => {
  const context = useContext(UNSAFE_DataRouterContext);
  const router = context?.router;

  useEffect(() => {
    if (!router || typeof document.startViewTransition !== "function") return;
    document.documentElement.classList.add("ios-vt");
    const original = router.navigate.bind(router) as (
      to: unknown,
      opts?: Record<string, unknown>,
    ) => Promise<void>;
    const patched = (
      to: unknown,
      opts?: Record<string, unknown>,
    ): Promise<void> => {
      const from = router.state.location.pathname;
      if (typeof to === "number") {
        // A swipe-back has already moved the page by hand
        if (document.documentElement.dataset.navDir !== "swipe") {
          setNavDirection("pop");
        }
        return original(to);
      }
      const next = targetPath(to, from);
      const kind = next == null ? "ios-tab" : transitionBetween(from, next);
      setNavDirection(
        kind === "ios-push" ? "push" : kind === "ios-pop" ? "pop" : "tab",
      );
      return original(to, { viewTransition: true, ...opts });
    };
    router.navigate = patched as typeof router.navigate;
    // The browser's own Back (Safari's edge swipe) is a pop too
    const onPop = () => {
      if (document.documentElement.dataset.navDir !== "swipe") {
        setNavDirection("pop");
      }
    };
    window.addEventListener("popstate", onPop);
    return () => {
      router.navigate = original as typeof router.navigate;
      window.removeEventListener("popstate", onPop);
      document.documentElement.classList.remove("ios-vt");
    };
  }, [router]);
};
