import { Check, Link2 } from "lucide-react";
import { useGetOne, useNotify } from "ra-core";
import { useState } from "react";
import { Button } from "@/components/ui/button";

import type { Contact, Deal } from "../types";
import { previewLink, previewTitle } from "./intakeLink";

const COPIED_FOR_MS = 2000;

/**
 * Copies the link to this job so it can be texted to Eric. The link's preview
 * shows the customer's name and the job.
 */
export const CopyLinkButton = ({ deal }: { deal: Deal }) => {
  const notify = useNotify();
  const contactId = deal.contact_ids?.[0];
  const { data: contact } = useGetOne<Contact>(
    "contacts",
    { id: contactId! },
    { enabled: contactId != null },
  );
  const [isCopied, setIsCopied] = useState(false);

  const copy = async () => {
    const customer = contact
      ? `${contact.first_name ?? ""} ${contact.last_name ?? ""}`
      : undefined;
    const url = previewLink(deal.id, previewTitle(deal.name, customer));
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
