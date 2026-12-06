import { useMemo } from "react";
import { useLocation } from "react-router";

export type PageTransition = "ios-push" | "ios-pop" | "ios-tab";

/**
 * How deep a path is in the app's hierarchy: /contacts is 1,
 * /contacts/12/show is 2. "show" and "edit" segments don't add a level.
 */
export const pathDepth = (pathname: string): number =>
  pathname
    .split("/")
    .filter((part) => part !== "" && part !== "show" && part !== "edit")
    .length;

/**
 * Which way a page arrives, like UIKit: deeper pages push in from the
 * right, shallower ones pop back from the left, and pages at the same level
 * (switching tabs) cross-fade.
 */
export const transitionBetween = (
  from: string | null,
  to: string,
): PageTransition => {
  if (from == null || from === to) return "ios-tab";
  const delta = pathDepth(to) - pathDepth(from);
  if (delta > 0) return "ios-push";
  if (delta < 0) return "ios-pop";
  return "ios-tab";
};

// One answer per history entry, so a re-render (or React's strict-mode double
// render) never replays or flips the animation.
let previousPath: string | null = null;
const decided = new Map<string, PageTransition>();

export const usePageTransition = (): PageTransition => {
  const { key, pathname } = useLocation();
  return useMemo(() => {
    const cacheKey = `${key}:${pathname}`;
    const known = decided.get(cacheKey);
    if (known) return known;
    const next = transitionBetween(previousPath, pathname);
    previousPath = pathname;
    decided.set(cacheKey, next);
    if (decided.size > 50) {
      const oldest = decided.keys().next().value;
      if (oldest) decided.delete(oldest);
    }
    return next;
  }, [key, pathname]);
};
