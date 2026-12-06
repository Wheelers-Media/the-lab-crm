import { FilterLiveForm, useListContext, useTranslate } from "ra-core";
import { SearchInput, type SearchInputProps } from "@/components/admin";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { useIsMobile } from "@/hooks/use-mobile";
import { ListFilter } from "lucide-react";

import { IosSearchField } from "../layout/ios";

export const ResponsiveFilters = ({
  children,
  searchInput,
}: {
  children: React.ReactNode;
  searchInput?: Partial<SearchInputProps>;
}) => {
  const translate = useTranslate();
  const {
    source = "q",
    className,
    ...otherSearchInputProps
  } = searchInput || {};
  const isMobile = useIsMobile();
  const { setFilters, filterValues } = useListContext();

  // Count active filters excluding the search filter
  const activeFiltersCount = Object.entries(filterValues || {}).filter(
    ([key]) => key !== source,
  ).length;

  const handleClearFilters = () => {
    // Preserve only the search filter
    const searchValue = filterValues[source];
    const preservedFilters = searchValue ? { [source]: searchValue } : {};
    setFilters(preservedFilters, []);
  };

  if (isMobile) {
    return (
      <div className="flex flex-1 items-center gap-1">
        <IosSearchField
          className={className}
          defaultValue={(filterValues?.[source] as string) ?? ""}
          onChange={(e) => {
            const { [source]: _q, ...rest } = filterValues ?? {};
            setFilters(
              e.target.value ? { ...rest, [source]: e.target.value } : rest,
            );
          }}
          placeholder={
            typeof otherSearchInputProps.placeholder === "string"
              ? otherSearchInputProps.placeholder
              : translate("ra.action.search")
          }
        />
        <Drawer>
          <DrawerTrigger asChild>
            <button
              type="button"
              className="ios-bar-button relative -mr-2"
              aria-label={
                activeFiltersCount
                  ? `${translate("ra.action.add_filter")}, ${activeFiltersCount} on`
                  : translate("ra.action.add_filter")
              }
            >
              <ListFilter className="size-6" strokeWidth={2} />
              {activeFiltersCount > 0 && (
                <span className="absolute top-1 right-1 grid h-[1.125rem] min-w-[1.125rem] place-items-center rounded-full bg-[var(--lab-blue)] px-1 text-[0.75rem] font-semibold leading-none text-white">
                  {activeFiltersCount}
                </span>
              )}
            </button>
          </DrawerTrigger>
          <DrawerContent className="h-[92dvh] data-[vaul-drawer-direction=bottom]:max-h-[92dvh]">
            <div className="ios-sheet-bar">
              <DrawerClose asChild>
                <button
                  type="button"
                  className="ios-bar-button justify-self-start"
                  onClick={handleClearFilters}
                >
                  {translate("ra.navigation.clear_filters", {
                    _: "Clear",
                  })}
                </button>
              </DrawerClose>
              <DrawerTitle className="ios-sheet-title">
                {translate("ra.action.add_filter")}
              </DrawerTitle>
              <DrawerClose asChild>
                <button type="button" className="ios-bar-button font-semibold">
                  Done
                </button>
              </DrawerClose>
            </div>
            <DrawerDescription className="sr-only">
              Narrow the list. Changes apply as you tap.
            </DrawerDescription>
            <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-4 pt-2 pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)]">
              {children}
            </div>
          </DrawerContent>
        </Drawer>
      </div>
    );
  }

  return (
    <div className="w-52 min-w-52 order-first pt-0.75 flex flex-col gap-4">
      <FilterLiveForm>
        <SearchInput source={source} {...otherSearchInputProps} />
      </FilterLiveForm>
      {children}
    </div>
  );
};
