import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { Link } from "react-router";

import { photoUrl } from "./services";
import { NextIcon, PrevIcon } from "./siteIcons";

export interface Slide {
  id: string;
  bay: "boutique" | "parts";
  photo: string;
  alt: string;
  focus: string;
  /** The outlined word behind the copy on a desktop. */
  ghost: string;
  eyebrow: string;
  title: ReactNode;
  text: ReactNode;
  chips?: Array<{ to: string; name: string; figure: string }>;
  actions: Array<{ to: string; label: string }>;
}

const EVERY_MS = 7_000;
const PAUSE_AFTER_TOUCH_MS = 12_000;

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The website's "What's on now" slideshow, behaving the same way: it moves on
 * every 7 seconds, waits 12 after a touch, and holds while it is off screen
 * or a keyboard user is inside it.
 */
export const Slideshow = ({ slides }: { slides: Slide[] }) => {
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const idleUntil = useRef(0);
  const [current, setCurrent] = useState(0);
  const count = slides.length;

  const go = (index: number) => {
    const el = track.current;
    const slide = el?.children[(index + count) % count] as
      | HTMLElement
      | undefined;
    if (!el || !slide) return;
    el.scrollTo({
      left: slide.offsetLeft,
      behavior: reducedMotion() ? "auto" : "smooth",
    });
  };
  const touched = () => {
    idleUntil.current = Date.now() + PAUSE_AFTER_TOUCH_MS;
  };
  const pick = (index: number) => {
    touched();
    go(index);
  };

  // The slide mostly in view is the current one, however it got there
  const onScroll = () => {
    const el = track.current;
    if (el?.clientWidth) setCurrent(Math.round(el.scrollLeft / el.clientWidth));
  };

  useEffect(() => {
    const timer = setInterval(() => {
      const el = root.current;
      if (!el || document.hidden || Date.now() < idleUntil.current) return;
      const box = el.getBoundingClientRect();
      const isOffScreen = box.bottom < box.height / 2;
      const keyboardInside =
        el.contains(document.activeElement) &&
        document.activeElement?.matches(":focus-visible");
      if (!isOffScreen && !keyboardInside) go(current + 1);
    }, EVERY_MS);
    return () => clearInterval(timer);
  });

  return (
    <section
      ref={root}
      className="promo"
      aria-roledescription="carousel"
      aria-label="What's on now at THE LAB"
    >
      <div
        ref={track}
        className="promo-track"
        tabIndex={-1}
        onScroll={onScroll}
        onPointerDown={touched}
      >
        {slides.map((s, i) => (
          <div
            key={s.id}
            id={`promo-${s.id}`}
            className={`promo-slide promo-slide--${s.bay} ${i === current ? "is-current" : ""}`}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${count}`}
          >
            <div className="promo-media">
              <img
                src={photoUrl(s.photo)}
                width="1024"
                height="576"
                alt={s.alt}
                loading={i ? "lazy" : undefined}
                style={{ "--focus": s.focus } as CSSProperties}
              />
              <span className="promo-ghost" aria-hidden="true">
                {s.ghost}
              </span>
            </div>
            <div className="promo-body">
              <p className="promo-eyebrow">{s.eyebrow}</p>
              <p className="display promo-title">{s.title}</p>
              <p className="promo-text">{s.text}</p>
              {s.chips?.length ? (
                <ul className="promo-chips">
                  {s.chips.map((chip) => (
                    <li key={chip.name} className="promo-chip">
                      <Link to={chip.to}>
                        <span className="promo-chip-name">{chip.name}</span>
                        <span className="promo-chip-price">{chip.figure}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
              <div className="btns">
                {s.actions.map((action, k) => (
                  <Link
                    key={action.to}
                    className={`btn ${k ? "btn-ghost" : "btn-primary"}`}
                    to={action.to}
                  >
                    {action.label}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="promo-nav">
        <div className="promo-dots">
          {slides.map((s, i) => (
            <button
              key={s.id}
              type="button"
              className="promo-dot"
              aria-label={`Slide ${i + 1}: ${s.eyebrow}`}
              aria-controls={`promo-${s.id}`}
              aria-current={i === current}
              onClick={() => pick(i)}
            />
          ))}
        </div>
        <div className="promo-ctrl">
          <button
            type="button"
            className="promo-btn"
            data-promo-prev
            aria-label="Previous slide"
            onClick={() => pick(current - 1)}
          >
            <PrevIcon />
          </button>
          <button
            type="button"
            className="promo-btn"
            data-promo-next
            aria-label="Next slide"
            onClick={() => pick(current + 1)}
          >
            <NextIcon />
          </button>
        </div>
      </div>
    </section>
  );
};
