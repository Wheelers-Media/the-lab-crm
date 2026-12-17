import { Route } from "react-router";

import { ServicePage } from "./ServicePage";
import { SERVICES } from "./services";
import { SiteGroup } from "./SiteGroup";

/** The website's addresses, shared by the desktop and phone apps. */
export const siteRoutes = [
  <Route
    key="/boutique"
    path="/boutique"
    element={<SiteGroup group="boutique" />}
  />,
  <Route key="/store" path="/store" element={<SiteGroup group="parts" />} />,
  ...SERVICES.map((service) => (
    <Route
      key={service.path}
      path={service.path}
      element={<ServicePage key={service.id} service={service} />}
    />
  )),
];
