import { Error } from "@/components/admin/error";
import { Notification } from "@/components/admin/notification";
import { Skeleton } from "@/components/ui/skeleton";
import { Suspense, type ReactNode } from "react";
import { ErrorBoundary } from "react-error-boundary";

import { DataImportProvider } from "../dataImport/DataImportProvider";
import { useConfigurationLoader } from "../root/useConfigurationLoader";
import { SkipLink } from "../misc/SkipLink";
import { SiteShell } from "../site/SiteShell";
import { PullToRefresh } from "./PullToRefresh";
import { ScrollMemory } from "./ScrollMemory";
import { SwipeBack } from "./SwipeBack";
import { useIosViewTransitions } from "./useIosViewTransitions";

export const MobileLayout = ({ children }: { children: ReactNode }) => {
  useConfigurationLoader();
  useIosViewTransitions();
  return (
    <DataImportProvider>
      <SkipLink />
      <PullToRefresh />
      <ScrollMemory />
      <SwipeBack />
      <SiteShell main="div">
        <ErrorBoundary FallbackComponent={Error}>
          <Suspense fallback={<Skeleton className="h-12 w-12 rounded-full" />}>
            {children}
          </Suspense>
        </ErrorBoundary>
      </SiteShell>
      <Notification
        mobileOffset={{
          bottom: "calc(var(--lab-phonebar-h) + var(--ios-safe-bottom) + 12px)",
          left: 12,
          right: 12,
        }}
      />
    </DataImportProvider>
  );
};
