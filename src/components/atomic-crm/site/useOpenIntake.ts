import { useStore } from "ra-core";

import type { SiteLink } from "./siteNav";

/** Intake opens the jobs board on its first stage, phone included. */
export const useOpenIntake = () => {
  const [, setStage] = useStore<string>("deals.mobile.stage");
  return ({ label }: Pick<SiteLink, "label">) =>
    label === "Intake" || label === "Jobs"
      ? () => setStage("intake")
      : undefined;
};
