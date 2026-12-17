import { useState } from "react";
import { useLongPress } from "@/hooks/use-long-press";
import { ActionSheet } from "../misc/ActionSheet";
import { SwipeRow } from "../misc/SwipeRow";
import { MessageSquare, Phone } from "lucide-react";
import { useContactActions } from "./contactActions";
import {
  type Identifier,
  RecordContextProvider,
  RecordRepresentation,
  useListContext,
  useLocaleState,
  useTimeout,
  useTranslate,
} from "ra-core";
import { type MouseEvent, useCallback, useRef } from "react";
import { Link } from "react-router";
import { ReferenceField } from "@/components/admin/reference-field";
import { TextField } from "@/components/admin/text-field";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { RotateCcw } from "lucide-react";

import { Status } from "../misc/Status";
import { formatRelativeDate } from "../misc/RelativeDate";
import type { Contact } from "../types";
import { Avatar } from "./Avatar";
import { TagsList } from "./TagsList";

export const ContactListContent = () => {
  const translate = useTranslate();
  const {
    data: contacts,
    error,
    isPending,
    onToggleItem,
    onSelect,
    selectedIds,
  } = useListContext<Contact>();
  const lastSelected = useRef<Identifier | null>(null);

  // Handle shift+click to select a range of rows
  const handleToggleItem = useCallback(
    (id: Identifier, event: MouseEvent) => {
      if (!contacts) return;

      const ids = contacts.map((contact) => contact.id);
      const lastSelectedIndex = lastSelected.current
        ? ids.indexOf(lastSelected.current)
        : -1;

      if (event.shiftKey && lastSelectedIndex !== -1) {
        const index = ids.indexOf(id);
        const idsBetweenSelections = ids.slice(
          Math.min(lastSelectedIndex, index),
          Math.max(lastSelectedIndex, index) + 1,
        );

        const isClickedItemSelected = selectedIds?.includes(id);
        const newSelectedIds = isClickedItemSelected
          ? selectedIds.filter((id) => !idsBetweenSelections.includes(id))
          : [...new Set([...selectedIds, ...idsBetweenSelections])];

        onSelect?.(newSelectedIds);
      } else {
        onToggleItem(id);
      }

      lastSelected.current = id;
    },
    [contacts, selectedIds, onSelect, onToggleItem],
  );

  if (isPending) {
    return <Skeleton className="w-full h-9" />;
  }

  if (error) {
    return null;
  }

  // The same name twice is usually one person entered twice: say so
  const sameName = contacts.reduce(
    (map, c) => map.set(fullName(c), (map.get(fullName(c)) ?? 0) + 1),
    new Map<string, number>(),
  );

  return (
    <div className="lab-people">
      <div className="lab-people-head" aria-hidden="true">
        <span />
        <span>Customer</span>
        <span>Status</span>
        <span>Tags</span>
        <span>Tasks</span>
        <span>Last seen</span>
      </div>
      {contacts.map((contact) => (
        <RecordContextProvider key={contact.id} value={contact}>
          <ContactItemContent
            contact={contact}
            handleToggleItem={handleToggleItem}
            twins={(sameName.get(fullName(contact)) ?? 1) - 1}
          />
        </RecordContextProvider>
      ))}

      {contacts.length === 0 && (
        <div className="p-4">
          <div className="text-muted-foreground">
            {translate("resources.contacts.empty.title", {})}
          </div>
        </div>
      )}
    </div>
  );
};

const fullName = (c: Contact) =>
  `${c.first_name ?? ""} ${c.last_name ?? ""}`.trim().toLowerCase();

const ContactItemContent = ({
  contact,
  handleToggleItem,
  twins,
}: {
  contact: Contact;
  handleToggleItem: (id: Identifier, event: MouseEvent) => void;
  /** Other customers on this page with the same name. */
  twins: number;
}) => {
  const [locale = "en"] = useLocaleState();
  const { selectedIds } = useListContext<Contact>();
  const lastActivity = contact.last_seen
    ? formatRelativeDate(contact.last_seen, locale)
    : null;

  return (
    <div className="lab-person">
      <div
        className="lab-person-check"
        onClick={(e) => handleToggleItem(contact.id, e)}
      >
        <Checkbox
          className="cursor-pointer"
          checked={selectedIds.includes(contact.id)}
          aria-label={`Select ${contact.first_name} ${contact.last_name ?? ""}`}
        />
      </div>
      <Link to={`/contacts/${contact.id}/show`} className="lab-person-link">
        <span className="lab-person-who">
          <Avatar />
          <span className="min-w-0">
            <b>
              {`${contact.first_name} ${contact.last_name ?? ""}`}
              {twins ? (
                <em title="Open both and merge them if they are one person">
                  Possible duplicate
                </em>
              ) : null}
            </b>
            <small>
              {contact.vehicle_label ?? null}
              {contact.vehicle_label && contact.company_id != null
                ? ", "
                : null}
              {contact.company_id != null ? (
                <ReferenceField
                  source="company_id"
                  reference="companies"
                  link={false}
                >
                  <TextField source="name" />
                </ReferenceField>
              ) : null}
              {!contact.vehicle_label && contact.company_id == null
                ? "No vehicle yet"
                : null}
            </small>
          </span>
        </span>
        <span className="lab-person-status">
          <Status status={contact.status} withLabel />
        </span>
        <span className="lab-person-tags">
          <TagsList />
        </span>
        <span className="lab-person-n">
          {contact.nb_tasks ? contact.nb_tasks : <i>None</i>}
        </span>
        <span className="lab-person-seen" title={contact.last_seen}>
          {lastActivity ?? "Never"}
        </span>
      </Link>
    </div>
  );
};

export const ContactListContentMobile = () => {
  const translate = useTranslate();
  const {
    data: contacts,
    error,
    isPending,
    refetch,
  } = useListContext<Contact>();
  const oneSecondHasPassed = useTimeout(1000);

  if (isPending) {
    if (!oneSecondHasPassed) {
      return null;
    }
    return (
      <>
        {[...Array(5)].map((_, index) => (
          <div
            key={index}
            className="flex flex-row items-center py-2 hover:bg-muted transition-colors first:rounded-t-xl last:rounded-b-xl"
          >
            <div className="flex flex-row gap-4 items-center mr-4">
              <Skeleton className="w-10 h-10 rounded-full" />
            </div>
            <div className="flex-1 min-w-0">
              <Skeleton className="w-32 h-5 mb-2" />
              <Skeleton className="w-48 h-4" />
            </div>
          </div>
        ))}
      </>
    );
  }

  if (error && !contacts) {
    return (
      <div className="p-4">
        <div className="text-center text-muted-foreground mb-4">
          {translate("resources.contacts.list.error_loading")}
        </div>
        <div className="text-center mt-2">
          <Button
            onClick={() => {
              refetch();
            }}
          >
            <RotateCcw />
            {translate("crm.common.retry")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="md:divide-y">
      {contacts.map((contact) => (
        <RecordContextProvider key={contact.id} value={contact}>
          <ContactItemContentMobile contact={contact} />
        </RecordContextProvider>
      ))}
      {contacts.length === 0 && (
        <div className="p-4">
          <div className="text-muted-foreground">
            {translate("resources.contacts.empty.title")}
          </div>
        </div>
      )}
    </div>
  );
};

const ContactItemContentMobile = ({ contact }: { contact: Contact }) => {
  const translate = useTranslate();
  const [sheetOpen, setSheetOpen] = useState(false);
  const longPress = useLongPress(() => setSheetOpen(true));
  const { sheet, quick } = useContactActions(contact);
  const [call, text] = quick;
  // Swipe left to call and right to text, like the phone's own lists
  const callAction = call.disabled
    ? undefined
    : {
        label: "Call",
        icon: Phone,
        tone: "good" as const,
        onTrigger: () => call.onSelect({} as React.MouseEvent),
      };
  const textAction = text.disabled
    ? undefined
    : {
        label: "Text",
        icon: MessageSquare,
        tone: "primary" as const,
        onTrigger: () => text.onSelect({} as React.MouseEvent),
      };
  return (
    <>
      <ActionSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title={[contact.first_name, contact.last_name]
          .filter(Boolean)
          .join(" ")}
        subtitle={contact.vehicle_label ?? undefined}
        actions={sheet.filter((a) => !a.disabled)}
      />
      <SwipeRow action={callAction} leading={textAction}>
        <Link
          to={`/contacts/${contact.id}/show`}
          {...longPress}
          data-long-press=""
          className="flex flex-row gap-4 items-center py-2.5 rounded-lg active:bg-muted transition-colors"
        >
          <Avatar />
          <div className="flex flex-col grow justify-between">
            <div className="flex-1 min-w-0">
              <div className="flex justify-between">
                <div className="font-medium">
                  <RecordRepresentation />
                </div>
                <Status status={contact.status} withLabel />
              </div>
              <div className="text-sm text-muted-foreground">
                <div className="flex flex-col gap-1">
                  <span>
                    {contact.vehicle_label
                      ? `${contact.vehicle_label}${contact.company_id != null ? " · " : ""}`
                      : null}
                    {contact.company_id != null && (
                      <ReferenceField
                        source="company_id"
                        reference="companies"
                        link={false}
                      >
                        <TextField source="name" />
                      </ReferenceField>
                    )}
                  </span>
                  {contact.nb_tasks ? (
                    <span>
                      {translate("crm.common.task_count", {
                        smart_count: contact.nb_tasks,
                      })}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </Link>
      </SwipeRow>
    </>
  );
};
