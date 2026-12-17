import { useEffect } from "react";
import { useTheme } from "@/components/admin/use-theme";

/** THE LAB has one look, and it is dark. */
export const useDarkOnly = () => {
  const { theme, setTheme } = useTheme();
  useEffect(() => {
    if (theme !== "dark") setTheme("dark");
  }, [theme, setTheme]);
};
