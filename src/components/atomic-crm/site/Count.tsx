/** How many are waiting, as a badge; nothing at all when none are. */
export const Count = ({ value }: { value?: number }) =>
  value ? (
    <span className="lab-count">{value > 99 ? "99+" : value}</span>
  ) : null;
