import { Link } from "react-router";

export interface RankRow {
  key: string;
  label: string;
  value: number;
  /** The figure as it reads: "$998 · 2 sold". */
  figure: string;
  to?: string;
}

/**
 * A ranked list as bars of one colour, every row labelled with its own figure,
 * so nothing has to be read off an axis or hovered for.
 */
export const RankBars = ({
  rows,
  empty,
}: {
  rows: RankRow[];
  empty: string;
}) => {
  if (!rows.length) {
    return <p className="py-2 text-sm text-muted-foreground">{empty}</p>;
  }
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((row) => {
        const body = (
          <>
            <span className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate">{row.label}</span>
              <span className="lab-num shrink-0 font-semibold">
                {row.figure}
              </span>
            </span>
            <span className="mt-1.5 block h-2 overflow-hidden rounded-sm bg-muted">
              <span
                className="block h-full rounded-r-sm bg-[var(--chart-this)]"
                style={{ width: `${(row.value / max) * 100}%` }}
              />
            </span>
          </>
        );
        return (
          <li key={row.key} title={`${row.label}: ${row.figure}`}>
            {row.to ? (
              <Link to={row.to} className="block hover:opacity-80">
                {body}
              </Link>
            ) : (
              body
            )}
          </li>
        );
      })}
    </ul>
  );
};
