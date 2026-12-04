import { Check, Link2 } from "lucide-react";
import { useNotify } from "ra-core";
import { useState } from "react";
import { Button } from "@/components/ui/button";

import { intakeUrl } from "./intakeLink";

const COPIED_FOR_MS = 2000;

/** Copies the link to this job so it can be texted to Eric. */
export const CopyLinkButton = ({ dealId }: { dealId: string | number }) => {
  const notify = useNotify();
  const [isCopied, setIsCopied] = useState(false);

  const copy = async () => {
    const url = intakeUrl(dealId);
    try {
      await navigator.clipboard.writeText(url);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), COPIED_FOR_MS);
    } catch {
      notify(`Could not copy. The link is ${url}`, {
        type: "warning",
        autoHideDuration: 15000,
      });
    }
  };

  return (
    <Button size="sm" variant="outline" onClick={copy}>
      {isCopied ? <Check className="size-4" /> : <Link2 className="size-4" />}
      {isCopied ? "Copied" : "Copy link"}
    </Button>
  );
};
