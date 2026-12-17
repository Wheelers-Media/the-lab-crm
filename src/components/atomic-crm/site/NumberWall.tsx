import type { ReactNode } from "react";
import { Link } from "react-router";

import { Counter } from "./Counter";

export interface WallNumber {
  label: string;
  value: string | number | undefined;
  note: string;
  to?: string;
  onClick?: () => void;
}

/** The figures that decide the day, as big as they fit, each one a door. */
export const NumberWall = ({
  numbers,
  label,
}: {
  numbers: WallNumber[];
  label: string;
}) => (
  <section
    className="lab-wall"
    aria-label={label}
    style={{ "--n": numbers.length } as React.CSSProperties}
  >
    {numbers.map(({ label: name, value, note, to, onClick }) => {
      const body: ReactNode = (
        <>
          <span className="lab-wall-l">{name}</span>
          <span className="lab-wall-n">
            {value == null ? "..." : <Counter text={value} />}
          </span>
          <span className="lab-wall-s">{note}</span>
        </>
      );
      return to ? (
        <Link key={name} to={to} onClick={onClick}>
          {body}
        </Link>
      ) : (
        <div key={name}>{body}</div>
      );
    })}
  </section>
);
