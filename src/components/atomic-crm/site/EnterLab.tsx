import { useEffect, useState } from "react";

import { photoUrl } from "./services";

const SEEN = "lab.entered";
const HOLD_MS = 1_100;
const OPEN_MS = 700;

const shouldPlay = (): boolean => {
  try {
    return (
      sessionStorage.getItem(SEEN) !== "1" &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  } catch {
    return false;
  }
};

/**
 * The step into the shop. Opening the app shows the website's front for a
 * moment, then its two bay doors slide apart and the owner's side is behind
 * them. Once per visit; a tap or any key goes straight in.
 */
export const EnterLab = () => {
  const [stage, setStage] = useState<"front" | "opening" | "done">(() =>
    shouldPlay() ? "front" : "done",
  );

  useEffect(() => {
    if (stage === "done") return;
    if (stage === "opening") {
      try {
        sessionStorage.setItem(SEEN, "1");
      } catch {
        /* it plays again next time */
      }
      const timer = setTimeout(() => setStage("done"), OPEN_MS);
      return () => clearTimeout(timer);
    }
    const enter = () => setStage("opening");
    const timer = setTimeout(enter, HOLD_MS);
    window.addEventListener("keydown", enter);
    window.addEventListener("pointerdown", enter);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", enter);
      window.removeEventListener("pointerdown", enter);
    };
  }, [stage]);

  if (stage === "done") return null;
  return (
    <div className="lab-enter" data-stage={stage} aria-hidden="true">
      <div
        className="lab-enter-door"
        style={{
          backgroundImage: `url(${photoUrl("boutique-detailing.jpg")})`,
        }}
      />
      <div
        className="lab-enter-door"
        style={{ backgroundImage: `url(${photoUrl("exhuast-systems.jpg")})` }}
      />
      <p className="lab-enter-title">
        Where <span>Grit</span>
        <br />
        Meets Luxury.
      </p>
    </div>
  );
};
