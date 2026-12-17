import { useMemo } from "react";

import { DashboardActivityLog } from "../dashboard/DashboardActivityLog";
import { HotContacts } from "../dashboard/HotContacts";
import { TasksList } from "../dashboard/TasksList";
import { CommandCenter } from "../operations/CommandCenter";
import { useIsMobile } from "@/hooks/use-mobile";

import { useConfigurationContext } from "../root/ConfigurationContext";
import { EnterLab } from "./EnterLab";
import { FigurePage } from "./FigurePage";
import { homeSlides } from "./homeSlides";
import { QuickTiles } from "./QuickTiles";
import { JobRows, LatestOrders } from "./RecordRows";
import { ServiceGrid } from "./ServiceGrid";
import { BOUTIQUE, PARTS } from "./services";
import { Slideshow } from "./Slideshow";
import { useSiteData } from "./useSiteData";

/**
 * The owner's home: the website's slider with only what matters now, the
 * most-used actions, then the shop in numbers and graphs.
 */
export const SiteHome = () => {
  const data = useSiteData();
  const isMobile = useIsMobile();
  const { attentionSnoozed } = useConfigurationContext();
  const slides = useMemo(
    () => homeSlides(data, attentionSnoozed),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.shop, data.period, attentionSnoozed],
  );
  const intake = useMemo(
    () => data.shop.deals.filter((d) => d.stage === "intake" && !d.archived_at),
    [data.shop.deals],
  );
  return (
    <>
      <EnterLab />
      <FigurePage
        top={
          data.error ? null : (
            <div className="site-scope lab-slider">
              <div className="lab-page">
                {data.isPending ? (
                  <section className="promo" aria-hidden="true" />
                ) : (
                  <Slideshow slides={slides} />
                )}
              </div>
            </div>
          )
        }
      >
        <QuickTiles />
        <CommandCenter variant={isMobile ? "phone" : "desktop"}>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <LatestOrders />
            <JobRows
              title="Intake"
              jobs={intake}
              isPending={data.isPending}
              empty="No new requests waiting."
            />
          </div>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <ServiceGrid
              title="The Boutique"
              to="/boutique"
              services={BOUTIQUE}
              data={data}
            />
            <ServiceGrid
              title="The Performance Shop"
              to="/store"
              services={PARTS}
              data={data}
            />
          </div>
        </CommandCenter>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <DashboardActivityLog />
          <div className="flex min-w-0 flex-col gap-4">
            <TasksList />
            <HotContacts />
          </div>
        </div>
      </FigurePage>
    </>
  );
};
