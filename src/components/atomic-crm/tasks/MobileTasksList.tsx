import { MobileContent } from "../layout/MobileContent";
import MobileHeader from "../layout/MobileHeader";
import { TasksListContent } from "./TasksListContent";
import { useTranslate } from "ra-core";

export const MobileTasksList = () => {
  const translate = useTranslate();
  return (
    <>
      <MobileHeader
        title={translate("resources.tasks.name", { smart_count: 2 })}
      />
      <MobileContent>
        <TasksListContent />
      </MobileContent>
    </>
  );
};
