import { Send } from "lucide-react";
import { useGetOne, useNotify } from "ra-core";
import { Button } from "@/components/ui/button";

import type { Contact, Deal } from "../types";
import { intakeMessage, intakeUrl } from "./intakeLink";

/**
 * Sends Eric a link to this job's intake so he can open it and build the
 * quote. On a phone it opens the share sheet (pick Eric in Messages); where
 * there is no share sheet the text and link are copied instead.
 */
export const SendToEricButton = ({ deal }: { deal: Deal }) => {
  const notify = useNotify();
  const contactId = deal.contact_ids?.[0];
  const { data: contact } = useGetOne<Contact>(
    "contacts",
    { id: contactId! },
    { enabled: contactId != null },
  );

  const send = async () => {
    const customer = contact
      ? [contact.first_name, contact.last_name].filter(Boolean).join(" ")
      : undefined;
    const text = intakeMessage(deal.name, customer);
    const url = intakeUrl(deal.id);

    if (navigator.share) {
      try {
        await navigator.share({ title: "Quote intake", text, url });
        return;
      } catch (error) {
        // Closing the share sheet is not an error worth showing
        if (error instanceof DOMException && error.name === "AbortError")
          return;
      }
    }

    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      notify("Link copied. Paste it in a text to Eric.");
    } catch {
      notify(`Could not copy. Send Eric this link: ${url}`, {
        type: "warning",
        autoHideDuration: 15000,
      });
    }
  };

  return (
    <Button size="sm" variant="outline" onClick={send}>
      <Send className="size-4" />
      Send to Eric
    </Button>
  );
};
