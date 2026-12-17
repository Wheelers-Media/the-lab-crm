import type { ReactNode } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import { MobileContent } from "../layout/MobileContent";
import type { Period } from "../operations/shopTime";
import { PERIODS, useSitePeriod } from "./useSiteData";

export const PeriodToggle = () => {
  const { period, setPeriod } = useSitePeriod();
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      value={period.value}
      onValueChange={(v) => v && setPeriod(v as Period)}
      aria-label="Period"
      className="grid w-full grid-cols-3 sm:flex sm:w-auto"
    >
      {PERIODS.map((p) => (
        <ToggleGroupItem key={p.value} value={p.value} className="px-3">
          {p.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
};

/** The container every page of figures shares, with room for a full-width top. */
export const FigurePage = ({
  top,
  children,
}: {
  top?: ReactNode;
  children: ReactNode;
}) => {
  const isMobile = useIsMobile();
  const body = <div className="flex flex-col gap-4">{children}</div>;
  return (
    <>
      {top}
      {isMobile ? (
        <MobileContent>{body}</MobileContent>
      ) : (
        <div className="mx-auto w-full max-w-[120rem] px-4 py-5 md:px-6 2xl:px-10">
          {body}
        </div>
      )}
    </>
  );
};
