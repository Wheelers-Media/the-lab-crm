import { useEffect, useRef, useState, type ReactNode } from "react";

import { MobileBackButton } from "../misc/MobileBackButton";
import { CreateMenu } from "./MobileNavigation";

interface MobileHeaderProps {
  /** The page's name. */
  title?: ReactNode;
  /**
   * Root pages (a tab, a list) show the title big in the page, and it folds
   * into the bar as you scroll, like Mail or Settings. Default: on when the
   * page has no back button.
   */
  large?: boolean;
  /** Small grey line above the large title ("Saturday, December 5"). */
  eyebrow?: ReactNode;
  /** Under the large title and scrolling with it: search, filters. */
  below?: ReactNode;
  /** A back button: where it goes and the previous page's name. */
  back?: { to?: string; label?: string };
  /**
   * For a detail page that shows its own big heading (a customer's name):
   * the bar title stays hidden until that heading scrolls away, and is not
   * the page's h1.
   */
  titleOnScroll?: boolean;
  /** Bar buttons before the + button (Edit, Filter). */
  trailing?: ReactNode;
  /** Leave the + (new customer, job, ...) button off. */
  hideCreate?: boolean;
  /** Custom leading content, for a bar that needs more than Back. */
  children?: ReactNode;
}

// The large title shrinks and fades over this many px of scroll
const TITLE_FOLD_PX = 40;

const useScrolledPast = (
  threshold: number,
  largeTitle: React.RefObject<HTMLElement | null>,
) => {
  const [past, setPast] = useState(false);
  useEffect(() => {
    let frame = 0;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const read = () => {
      frame = 0;
      const y = window.scrollY;
      setPast(y > threshold);
      const el = largeTitle.current;
      if (!el) return;
      // Fold the big title toward the bar instead of just covering it
      const p = Math.min(1, Math.max(0, y / TITLE_FOLD_PX));
      el.style.opacity = String(1 - p * 0.9);
      el.style.transform = reduced || p === 0 ? "" : `scale(${1 - 0.14 * p})`;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [threshold, largeTitle]);
  return past;
};

/**
 * The iOS navigation bar: back on the leading side, the title in the
 * centre, actions and + on the trailing side. Solid black like the
 * website's header; a hairline appears once content scrolls under it.
 */
const MobileHeader = ({
  title,
  large,
  eyebrow,
  below,
  back,
  titleOnScroll,
  trailing,
  hideCreate,
  children,
}: MobileHeaderProps) => {
  const isLarge = large ?? (back == null && children == null && title != null);
  // Large title: folds once it has scrolled under the bar (~44pt).
  // Detail page: once its own heading (~64pt down) has gone.
  const largeTitleRef = useRef<HTMLHeadingElement>(null);
  const collapsed = useScrolledPast(
    isLarge ? 36 : titleOnScroll ? 64 : 1,
    largeTitleRef,
  );
  const reveal = isLarge || titleOnScroll ? "scroll" : undefined;
  const TitleTag = isLarge || titleOnScroll ? "p" : "h1";

  return (
    <>
      <header className="ios-navbar" data-collapsed={collapsed}>
        <div className="ios-navbar-leading">
          {back ? <MobileBackButton to={back.to} label={back.label} /> : null}
          {children}
        </div>
        {title != null ? (
          <TitleTag
            className="ios-navbar-title"
            data-reveal={reveal}
            aria-hidden={reveal ? true : undefined}
          >
            <span>{title}</span>
          </TitleTag>
        ) : null}
        <div className="ios-navbar-trailing">
          {trailing}
          {hideCreate ? null : <CreateMenu />}
        </div>
      </header>
      {isLarge ? (
        <div className="ios-large-title-wrap">
          <h1 className="ios-large-title" ref={largeTitleRef}>
            {eyebrow ? (
              <span className="ios-large-title-eyebrow">{eyebrow}</span>
            ) : null}
            {title}
          </h1>
          {below ? <div className="ios-large-title-below">{below}</div> : null}
        </div>
      ) : null}
    </>
  );
};

export default MobileHeader;
