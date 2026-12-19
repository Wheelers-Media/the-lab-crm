import { useTranslate } from "ra-core";
import { useSearchParams } from "react-router";

import { AddTask } from "./AddTask";
import { TaskFocus } from "./TaskFocus";
import { TasksListContent } from "./TasksListContent";

/** Focus (one task at a time) or the full list, kept in the address. */
export const useTasksView = () => {
  const [params, setParams] = useSearchParams();
  const view = params.get("view") === "list" ? "list" : "focus";
  const setView = (next: "focus" | "list") =>
    setParams(next === "list" ? { view: "list" } : {}, { replace: true });
  return { view, setView } as const;
};

export const TasksViewSwitch = () => {
  const { view, setView } = useTasksView();
  return (
    <div className="lab-tf-switch" role="group" aria-label="Show tasks as">
      {(["focus", "list"] as const).map((v) => (
        <button
          key={v}
          type="button"
          aria-pressed={view === v}
          onClick={() => setView(v)}
        >
          {v === "focus" ? "One at a time" : "List"}
        </button>
      ))}
    </div>
  );
};

/**
 * Tasks on a desktop: one decision at a time by default, the most important
 * first, or every open task as a list.
 */
export const TasksPage = () => {
  const translate = useTranslate();
  const { view } = useTasksView();
  return (
    <div className="mt-2 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-display uppercase tracking-wide">
          {translate("resources.tasks.name", { smart_count: 2 })}
        </h1>
        <div className="flex items-center gap-3">
          <TasksViewSwitch />
          <AddTask selectContact />
        </div>
      </div>
      {view === "focus" ? <TaskFocus /> : <TasksListContent columns />}
    </div>
  );
};
