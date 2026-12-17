import { useIsMobile } from "@/hooks/use-mobile";

import { Counter } from "./Counter";
import { useInView } from "../operations/useInView";

export interface Tower {
  key: string;
  label: string;
  value: number;
}

/** Columns that carry their own figure, so there is no axis to read. */
export const Towers = ({
  title,
  towers,
  format,
  short = format,
  side = "boutique",
  isRunning,
}: {
  title: string;
  towers: Tower[];
  format: (value: number) => string;
  /** For a phone, where eight columns leave little room: "$4.5k". */
  short?: (value: number) => string;
  side?: "boutique" | "parts";
  /** The last column is a period that has not ended. */
  isRunning?: boolean;
}) => {
  const [ref, inView] = useInView<HTMLOListElement>();
  const say = useIsMobile() ? short : format;
  const max = Math.max(1, ...towers.map((t) => t.value));
  return (
    <section className="lab-block">
      <div className="lab-block-head">
        <h2>{title}</h2>
      </div>
      <ol className="lab-towers" ref={ref} data-in={inView ? "" : undefined}>
        {towers.map(({ key, label, value }, i) => {
          const running = isRunning && i === towers.length - 1;
          return (
            <li key={key} data-running={running ? "" : undefined}>
              <b>
                <Counter text={say(value)} />
              </b>
              <i
                data-side={side}
                style={{ height: `${(value / max) * 100}%` }}
              />
              <span>
                {label}
                {running ? " so far" : ""}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
};
