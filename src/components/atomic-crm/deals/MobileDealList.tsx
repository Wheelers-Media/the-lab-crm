import { ListBase } from "ra-core";
import { matchPath, useLocation } from "react-router";

import MobileHeader from "../layout/MobileHeader";
import { MobileContent } from "../layout/MobileContent";
import { DealCreate } from "./DealCreate";
import { DealEdit } from "./DealEdit";
import { DealShow } from "./DealShow";
import { JobBoard } from "./JobBoard";

const MobileDealRoutes = () => {
  const location = useLocation();
  const matchCreate = matchPath("/deals/create", location.pathname);
  const matchShow = matchPath("/deals/:id/show", location.pathname);
  const matchEdit = matchPath("/deals/:id", location.pathname);
  return (
    <>
      <DealCreate open={!!matchCreate} />
      <DealEdit open={!!matchEdit && !matchCreate} id={matchEdit?.params.id} />
      <DealShow open={!!matchShow} id={matchShow?.params.id} />
    </>
  );
};

export const MobileDealList = () => (
  <ListBase
    resource="deals"
    perPage={1000}
    filter={{ "archived_at@is": null }}
    sort={{ field: "index", order: "DESC" }}
    disableSyncWithLocation
  >
    <MobileHeader title="Jobs" />
    <MobileContent>
      <JobBoard />
    </MobileContent>
    <MobileDealRoutes />
  </ListBase>
);
