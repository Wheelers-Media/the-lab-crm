import { Counter } from "./Counter";
import { Link } from "react-router";

export interface RankRow {
  key: string;
  label: string;
  value: number;
  figure: string;
  /** Quieter, under the name: "2 sold". */
  note?: string;
  to?: string;
  /** Instead of a link: what a tap on the row does. */
  onPick?: () => void;
}

/**
 * A leaderboard: the bar is the row, with the name and a big figure on top of
 * it, so nothing has to be read off an axis or hovered for.
 */
export const RankBars = ({
  rows,
  empty,
}: {
  rows: RankRow[];
  empty: string;
}) => {
  if (!rows.length) return <p className="lab-empty">{empty}</p>;
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ol className="lab-board">
      {rows.map(({ key, label, value, figure, note, to, onPick }) => {
        const body = (
          <>
            <i style={{ width: `${(value / max) * 100}%` }} />
            <span title={label}>
              {label}
              {note ? <small>{note}</small> : null}
            </span>
            <b>
              <Counter text={figure} />
            </b>
          </>
        );
        return (
          <li key={key}>
            {to ? (
              <Link to={to}>{body}</Link>
            ) : onPick ? (
              <button type="button" onClick={onPick}>
                {body}
              </button>
            ) : (
              body
            )}
          </li>
        );
      })}
    </ol>
  );
};
