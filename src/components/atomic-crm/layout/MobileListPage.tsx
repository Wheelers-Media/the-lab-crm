import { ListBase, useListContext, type RaRecord } from "ra-core";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import { MobileContent } from "./MobileContent";
import MobileHeader from "./MobileHeader";
import { IosChip, IosGroup, IosSearchField } from "./ios";

const PAGE = 30;

interface MobileListPageProps<T extends RaRecord> {
  resource: string;
  title: string;
  sort: { field: string; order: "ASC" | "DESC" };
  filter?: Record<string, unknown>;
  /** Optional chips or search under the header. */
  toolbar?: ReactNode;
  empty: string;
  renderItem: (record: T) => ReactNode;
  /** Rows sit in one inset grouped list (IosRow items) instead of cards. */
  grouped?: boolean;
}

const Items = <T extends RaRecord>({
  empty,
  renderItem,
  grouped,
}: Pick<MobileListPageProps<T>, "empty" | "renderItem" | "grouped">) => {
  const { data, isPending, total, perPage, setPerPage } = useListContext<T>();
  if (isPending) {
    return (
      <div className="flex flex-col gap-2" aria-busy="true">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-16 w-full rounded-[14px]" />
        ))}
      </div>
    );
  }
  if (!data?.length) {
    return (
      <p className="py-16 text-center text-[1.0625rem] text-[var(--ios-label-2)]">
        {empty}
      </p>
    );
  }
  const more =
    total != null && total > data.length ? (
      <Button variant="ghost" onClick={() => setPerPage(perPage + PAGE)}>
        Show more ({total - data.length} left)
      </Button>
    ) : null;
  if (grouped) {
    return (
      <div className="flex flex-col gap-3">
        <IosGroup>
          {data.map((record) => (
            <div key={record.id}>{renderItem(record)}</div>
          ))}
        </IosGroup>
        {more}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2.5">
      {data.map((record) => (
        <div key={record.id}>{renderItem(record)}</div>
      ))}
      {more}
    </div>
  );
};

/** A phone list: large title, search or filters under it, cards or grouped
 * rows, and "show more" instead of pages. */
export const MobileListPage = <T extends RaRecord>({
  resource,
  title,
  sort,
  filter,
  toolbar,
  empty,
  renderItem,
  grouped,
}: MobileListPageProps<T>) => (
  <ListBase
    resource={resource}
    perPage={PAGE}
    sort={sort}
    filter={filter}
    disableSyncWithLocation
    // Keep search, chips and "show more" when coming back to the list
    storeKey={`mobile.${resource}.${title}`}
  >
    <MobileHeader title={title} below={toolbar} />
    <MobileContent>
      <Items<T> empty={empty} renderItem={renderItem} grouped={grouped} />
    </MobileContent>
  </ListBase>
);

/** A toggle chip that adds or removes one filter on the current list. */
export const MobileFilterChip = ({
  label,
  value,
}: {
  label: string;
  value: Record<string, unknown>;
}) => {
  const { filterValues, setFilters } = useListContext();
  const keys = Object.keys(value);
  const active = keys.every(
    (k) => JSON.stringify((filterValues ?? {})[k]) === JSON.stringify(value[k]),
  );
  const toggle = () => {
    const next = { ...(filterValues ?? {}) };
    if (active) keys.forEach((k) => delete next[k]);
    else Object.assign(next, value);
    setFilters(next);
  };
  return (
    <IosChip pressed={active} onClick={toggle}>
      {label}
    </IosChip>
  );
};

/** Search box for a phone list; uses the provider's "q" full-text filter. */
export const MobileSearch = ({ placeholder }: { placeholder: string }) => {
  const { filterValues, setFilters } = useListContext();
  return (
    <IosSearchField
      defaultValue={(filterValues?.q as string) ?? ""}
      onChange={(e) => {
        const { q: _q, ...rest } = filterValues ?? {};
        setFilters(e.target.value ? { ...rest, q: e.target.value } : rest);
      }}
      placeholder={placeholder}
    />
  );
};
