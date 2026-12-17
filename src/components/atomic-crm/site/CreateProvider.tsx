import { type ReactNode, useState } from "react";
import { useMatch, useNavigate } from "react-router";
import { useIsMobile } from "@/hooks/use-mobile";

import { AppointmentCreateDialog } from "../calendar/AddAppointment";
import { ContactCreateSheet } from "../contacts/ContactCreateSheet";
import { NoteCreateSheet } from "../notes/NoteCreateSheet";
import { shopDayKey } from "../operations/shopTime";
import { TaskCreateSheet } from "../tasks/TaskCreateSheet";
import {
  CreateContext,
  type CreateKind,
  type CreateOptions,
} from "./createContext";

/** Holds the "new customer, booking, task, note" forms, one open at a time. */
export const CreateProvider = ({ children }: { children: ReactNode }) => {
  const [open, setOpen] = useState<CreateKind | null>(null);
  const [day, setDay] = useState<string>();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  // On a customer's page a new task, note or booking is for that customer
  const id = useMatch("/contacts/:id/*")?.params.id;
  const contact_id = id === "create" ? undefined : id;

  const create = (kind: CreateKind, options?: CreateOptions) => {
    setDay(options?.day);
    if (kind === "job") navigate("/deals/create");
    // The desktop app has a full page for a new customer
    else if (kind === "customer" && !isMobile) navigate("/contacts/create");
    else setOpen(kind);
  };
  const sheet = (kind: CreateKind) => ({
    open: open === kind,
    onOpenChange: (isOpen: boolean) => setOpen(isOpen ? kind : null),
  });

  return (
    <CreateContext.Provider value={create}>
      {children}
      {open === "booking" ? (
        <AppointmentCreateDialog
          {...sheet("booking")}
          defaults={{ day: day ?? shopDayKey(new Date()), contact_id }}
        />
      ) : null}
      {open === "customer" ? (
        <ContactCreateSheet {...sheet("customer")} />
      ) : null}
      {open === "task" ? (
        <TaskCreateSheet {...sheet("task")} contact_id={contact_id} />
      ) : null}
      {open === "note" ? (
        <NoteCreateSheet {...sheet("note")} contact_id={contact_id} />
      ) : null}
    </CreateContext.Provider>
  );
};
