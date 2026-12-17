import { type ReactNode, useEffect } from "react";
import { useLocation } from "react-router";
import { useTheme } from "@/components/admin/use-theme";
import { cn } from "@/lib/utils";

import { isSitePage } from "./services";
import "./site.css";
import "./site-crm.css";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

/**
 * The website around everything: its header above, its footer below. The
 * website's own pages run full width; the CRM's screens sit in `tools`.
 */
export const SiteShell = ({
  children,
  toolsClassName,
  tools: Tools = "main",
}: {
  children: ReactNode;
  /** "div" when the screens bring their own <main> (the phone app). */
  tools?: "main" | "div";
  toolsClassName?: string;
}) => {
  const { pathname } = useLocation();
  const { theme, setTheme } = useTheme();
  // The website has one look, and it is dark
  useEffect(() => {
    if (theme !== "dark") setTheme("dark");
  }, [theme, setTheme]);

  return (
    <>
      <SiteHeader />
      {isSitePage(pathname) ? (
        <main id="main-content" tabIndex={-1} className="site-scope">
          <div className="lab-page">{children}</div>
        </main>
      ) : (
        <Tools
          id={Tools === "main" ? "main-content" : undefined}
          tabIndex={Tools === "main" ? -1 : undefined}
          className={cn("site-tools", toolsClassName)}
        >
          {children}
        </Tools>
      )}
      <SiteFooter />
    </>
  );
};
