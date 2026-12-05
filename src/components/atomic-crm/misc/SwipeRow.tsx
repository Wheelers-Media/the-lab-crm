import type { LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { createVelocityTracker, springTo } from "@/lib/spring";

// Drag past this to trigger the action on release
const TRIGGER_PX = 88;
// A drag this far is a swipe, not a tap
const SLOP_PX = 8;

export type SwipeAction = {
  label: string;
  icon: LucideIcon;
  /** Background behind the row while swiping. */
  tone: "good" | "primary" | "danger" | "warn";
  onTrigger: () => void;
};

const TONES: Record<SwipeAction["tone"], string> = {
  good: "bg-emerald-600 text-white",
  primary: "bg-primary text-primary-foreground",
  danger: "bg-red-600 text-white",
  warn: "bg-amber-500 text-black",
};

/**
 * A list row you can swipe, like Mail and Reminders: swipe left for the
 * trailing action (remove, cancel, call), swipe right for the leading one
 * (done, next step). The action shows behind the row and runs on release past
 * the threshold, with a light haptic tick. Every swipe action is in the row's
 * hold menu too, so nothing depends on knowing the gesture.
 */
export const SwipeRow = ({
  action,
  leading,
  children,
  className = "rounded-lg",
}: {
  /** Swipe left. */
  action?: SwipeAction;
  /** Swipe right. */
  leading?: SwipeAction;
  children: ReactNode;
  className?: string;
}) => {
  const [offset, setOffset] = useState(0);
  const offsetRef = useRef(0);
  const tracker = useRef(createVelocityTracker());
  const stopSpring = useRef<(() => void) | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const horizontal = useRef(false);
  const swiped = useRef(false);
  const armed = useRef(false);

  const moveTo = (x: number) => {
    offsetRef.current = x;
    setOffset(x);
  };
  // On release the row springs home with the finger's velocity
  const springHome = () => {
    stopSpring.current?.();
    stopSpring.current = springTo({
      from: offsetRef.current,
      velocity: tracker.current.velocity(),
      onUpdate: moveTo,
      onComplete: () => {
        stopSpring.current = null;
      },
    });
    tracker.current.reset();
  };
  useEffect(() => () => stopSpring.current?.(), []);

  if (!action && !leading) return <>{children}</>;
  const shown = offset < 0 ? action : offset > 0 ? leading : undefined;
  const past = Math.abs(offset) >= TRIGGER_PX;
  const Icon = shown?.icon;

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {shown && Icon ? (
        <div
          aria-hidden
          className={`absolute inset-0 flex items-center gap-2 px-5 text-sm font-semibold ${
            offset < 0 ? "justify-end" : "justify-start"
          } ${TONES[shown.tone]}`}
        >
          <Icon
            className={`size-5 transition-transform ${past ? "scale-110" : "scale-90"}`}
          />
          {shown.label}
        </div>
      ) : null}
      <div
        className="relative bg-background touch-pan-y"
        style={{
          transform: offset ? `translateX(${offset}px)` : undefined,
        }}
        onTouchStart={(e) => {
          const t = e.touches[0];
          stopSpring.current?.();
          stopSpring.current = null;
          tracker.current.reset();
          start.current = { x: t.clientX - offsetRef.current, y: t.clientY };
          horizontal.current = false;
          swiped.current = false;
          armed.current = false;
        }}
        onTouchMove={(e) => {
          if (!start.current) return;
          const t = e.touches[0];
          const dx = t.clientX - start.current.x;
          const dy = t.clientY - start.current.y;
          if (!horizontal.current) {
            if (Math.abs(dy) > Math.abs(dx) || Math.abs(dx) < SLOP_PX) return;
            horizontal.current = true;
            swiped.current = true;
          }
          // Only the directions that have an action move the row
          const next = Math.max(
            action ? -Infinity : 0,
            Math.min(leading ? Infinity : 0, dx),
          );
          // Tick once when crossing the threshold
          if (Math.abs(next) >= TRIGGER_PX && !armed.current) {
            armed.current = true;
            navigator.vibrate?.(10);
          } else if (Math.abs(next) < TRIGGER_PX) armed.current = false;
          moveTo(next);
          tracker.current.push(next, e.timeStamp);
        }}
        onTouchEnd={() => {
          if (horizontal.current && past) shown?.onTrigger();
          springHome();
          start.current = null;
        }}
        onTouchCancel={() => {
          springHome();
          start.current = null;
        }}
        onClickCapture={(e) => {
          // A swipe is not a tap on the row
          if (swiped.current) {
            e.preventDefault();
            e.stopPropagation();
            swiped.current = false;
          }
        }}
      >
        {children}
      </div>
    </div>
  );
};
