import { Error } from "@/components/admin/error";
import { Notification } from "@/components/admin/notification";
import { Skeleton } from "@/components/ui/skeleton";
import { Suspense, type ReactNode } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { useLocation } from "react-router";

import { DataImportProvider } from "../dataImport/DataImportProvider";
import { useConfigurationLoader } from "../root/useConfigurationLoader";
import { SkipLink } from "../misc/SkipLink";
import { CreateMenu } from "./CreateMenu";
import { isSitePage } from "../site/services";
import { SiteShell } from "../site/SiteShell";
import { PullToRefresh } from "./PullToRefresh";
import { ScrollMemory } from "./ScrollMemory";
import { SwipeBack } from "./SwipeBack";
import { useIosViewTransitions } from "./useIosViewTransitions";

export const MobileLayout = ({ children }: { children: ReactNode }) => {
  const { pathname } = useLocation();
  useConfigurationLoader();
  useIosViewTransitions();
  return (
    <DataImportProvider>
      <SkipLink />
      <PullToRefresh />
      <ScrollMemory />
      <SwipeBack />
      <SiteShell tools="div">
        <ErrorBoundary FallbackComponent={Error}>
          <Suspense fallback={<Skeleton className="h-12 w-12 rounded-full" />}>
            {children}
          </Suspense>
        </ErrorBoundary>
      </SiteShell>
      {isSitePage(pathname) ? <CreateMenu floating /> : null}
      <Notification
        mobileOffset={{
          bottom: "calc(var(--ios-safe-bottom) + 12px)",
          left: 12,
          right: 12,
        }}
      />
    </DataImportProvider>
  );
};
