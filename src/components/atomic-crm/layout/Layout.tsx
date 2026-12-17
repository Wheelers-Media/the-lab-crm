import { Suspense, type ReactNode } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { Notification } from "@/components/admin/notification";
import { Error } from "@/components/admin/error";
import { Skeleton } from "@/components/ui/skeleton";

import { DataImportProvider } from "../dataImport/DataImportProvider";
import { SkipLink } from "../misc/SkipLink";
import { useConfigurationLoader } from "../root/useConfigurationLoader";
import { SiteShell } from "../site/SiteShell";
import { PhoneDesktopNotice } from "./PhoneDesktopNotice";
import { ScrollMemory } from "./ScrollMemory";

/** THE LAB's website around every page; see site/SiteShell. */
export const Layout = ({ children }: { children: ReactNode }) => {
  useConfigurationLoader();
  return (
    <DataImportProvider>
      <SkipLink />
      <ScrollMemory />
      <SiteShell
        // Fluid: a wide monitor shows more columns, not wider margins
        toolsClassName="mx-auto min-h-[70svh] w-full max-w-[120rem] px-4 py-6 md:px-6 2xl:px-10"
      >
        <PhoneDesktopNotice />
        <ErrorBoundary FallbackComponent={Error}>
          <Suspense fallback={<Skeleton className="h-12 w-12 rounded-full" />}>
            {children}
          </Suspense>
        </ErrorBoundary>
      </SiteShell>
      <Notification />
    </DataImportProvider>
  );
};
