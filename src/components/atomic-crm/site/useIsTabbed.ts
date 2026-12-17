import { useEffect, useState } from "react";

/** Below this the shop runs as an app: a tab bar, sheets, no menu bar. */
const QUERY = "(max-width: 1023px)";

/** iPhone and iPad (portrait): the app layout, with the tab bar. */
export const useIsTabbed = (): boolean => {
  const [tabbed, setTabbed] = useState(
    () => typeof window !== "undefined" && window.matchMedia(QUERY).matches,
  );
  useEffect(() => {
    const list = window.matchMedia(QUERY);
    const onChange = () => setTabbed(list.matches);
    list.addEventListener("change", onChange);
    return () => list.removeEventListener("change", onChange);
  }, []);
  return tabbed;
};
