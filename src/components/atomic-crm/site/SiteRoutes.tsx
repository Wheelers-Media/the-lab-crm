import { Navigate, Route } from "react-router";

import { GroupPage } from "./GroupPage";
import { ServicePage } from "./ServicePage";
import { SERVICES } from "./services";

/** The website's addresses, shared by the desktop and phone apps. */
export const siteRoutes = [
  <Route
    key="/boutique"
    path="/boutique"
    element={<GroupPage key="boutique" group="boutique" />}
  />,
  <Route
    key="/store"
    path="/store"
    element={<GroupPage key="parts" group="parts" />}
  />,
  ...SERVICES.map((service) => (
    <Route
      key={service.path}
      path={service.path}
      element={<ServicePage key={service.id} service={service} />}
    />
  )),
  // The dashboard is part of Home now
  <Route
    key="/overview"
    path="/overview"
    element={<Navigate to="/" replace />}
  />,
];
