import { useIsMobile } from "@/hooks/use-mobile";

import { DashboardActivityLog } from "../dashboard/DashboardActivityLog";
import { HotContacts } from "../dashboard/HotContacts";
import { TasksList } from "../dashboard/TasksList";
import { CommandCenter } from "../operations/CommandCenter";
import { FigurePage } from "./FigurePage";

/** Every chart on one page: goals, trends, movers, pipeline and activity. */
export const OverviewPage = () => {
  const isMobile = useIsMobile();
  return (
    <FigurePage>
      <CommandCenter variant={isMobile ? "phone" : "desktop"} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <DashboardActivityLog />
        <div className="flex min-w-0 flex-col gap-4">
          <TasksList />
          <HotContacts />
        </div>
      </div>
    </FigurePage>
  );
};
