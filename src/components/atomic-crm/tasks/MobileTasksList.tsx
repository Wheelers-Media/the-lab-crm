import { MobileContent } from "../layout/MobileContent";
import MobileHeader from "../layout/MobileHeader";
import { TaskFocus } from "./TaskFocus";
import { TasksListContent } from "./TasksListContent";
import { TasksViewSwitch, useTasksView } from "./TasksPage";
import { useTranslate } from "ra-core";

export const MobileTasksList = () => {
  const translate = useTranslate();
  const { view } = useTasksView();
  return (
    <>
      <MobileHeader
        title={translate("resources.tasks.name", { smart_count: 2 })}
      />
      <MobileContent>
        <div className="mb-4 flex justify-center">
          <TasksViewSwitch />
        </div>
        {view === "focus" ? <TaskFocus /> : <TasksListContent />}
      </MobileContent>
    </>
  );
};
