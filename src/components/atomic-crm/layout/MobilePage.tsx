import type { ReactNode } from "react";
import { useIsMobile } from "@/hooks/use-mobile";

import { MobileContent } from "./MobileContent";
import MobileHeader from "./MobileHeader";

/**
 * Chrome for the custom full-page screens (Calendar, Numbers, Shop floor,
 * Reviews) on a phone: the iOS navigation bar with a large title, and the
 * page body under it with room for the tab bar. The pages hide their own
 * desktop heading on a phone (max-md:hidden) so the title is said once.
 * On a desktop the CRM layout already provides all of that.
 */
export const MobilePage = ({
  children,
  title,
  className,
}: {
  children: ReactNode;
  title: string;
  className?: string;
}) => {
  const isMobile = useIsMobile();
  if (!isMobile) return <>{children}</>;
  return (
    <>
      <MobileHeader title={title} />
      <MobileContent className={className}>{children}</MobileContent>
    </>
  );
};
