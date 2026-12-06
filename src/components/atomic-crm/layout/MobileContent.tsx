import { type ReactNode } from "react";

import { cn } from "@/lib/utils";
import { usePageTransition } from "./usePageTransition";

/** The phone page body under the iOS navigation bar. */
export const MobileContent = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => {
  const transition = usePageTransition();
  return (
    <main
      className={cn("ios-content", transition, className)}
      id="main-content"
      tabIndex={-1}
    >
      {children}
    </main>
  );
};
