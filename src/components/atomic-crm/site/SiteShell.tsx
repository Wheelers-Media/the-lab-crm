import { type ReactNode, useEffect } from "react";
import { useLocation, useNavigationType } from "react-router";
import { cn } from "@/lib/utils";

import { CreateProvider } from "./CreateProvider";
import { TabBar } from "./TabBar";
import { ToolTop } from "./ToolTop";
import { useIsTabbed } from "./useIsTabbed";
import { usePageEnter } from "./usePageEnter";
import { isSitePage } from "./services";
import "./site.css";
import "./site-crm.css";
import "./site-header.css";
import "./site-figures.css";
import "./site-charts.css";
import "./site-checks.css";
import "./service-colors.css";
import "./site-dash.css";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { useDarkOnly } from "./useDarkOnly";

/**
 * The website's header around every screen. Pages of figures bring their own
 * container; every other screen gets `toolsClassName`.
 */
export const SiteShell = ({
  children,
  toolsClassName,
  main: Main = "main",
}: {
  children: ReactNode;
  toolsClassName?: string;
  /** "div" when the screens bring their own <main> (the phone app). */
  main?: "main" | "div";
}) => {
  const { pathname } = useLocation();
  const isTabbed = useIsTabbed();
  const enter = usePageEnter(pathname);
  useDarkOnly();
  // A new page starts at its top; Back keeps the place the browser restores
  const arrival = useNavigationType();
  useEffect(() => {
    if (arrival !== "POP") window.scrollTo(0, 0);
  }, [pathname, arrival]);
  return (
    <CreateProvider>
      <SiteHeader />
      <Main
        ref={enter}
        id={Main === "main" ? "main-content" : undefined}
        tabIndex={Main === "main" ? -1 : undefined}
        className={cn("site-tools", !isSitePage(pathname) && toolsClassName)}
      >
        <ToolTop />
        {children}
      </Main>
      <SiteFooter />
      {isTabbed ? <TabBar /> : null}
    </CreateProvider>
  );
};
