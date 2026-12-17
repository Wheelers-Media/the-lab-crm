import {
  CalendarPlus,
  KanbanSquare,
  ListTodo,
  Plus,
  StickyNote,
  Users,
} from "lucide-react";
import { useTranslate } from "ra-core";
import { useState } from "react";
import { useMatch, useNavigate } from "react-router";

import { AppointmentCreateDialog } from "../calendar/AddAppointment";
import { ContactCreateSheet } from "../contacts/ContactCreateSheet";
import { ActionSheet } from "../misc/ActionSheet";
import { NoteCreateSheet } from "../notes/NoteCreateSheet";
import { shopDayKey } from "../operations/shopTime";
import { TaskCreateSheet } from "../tasks/TaskCreateSheet";

/**
 * The top bar's + button: new customer, job, appointment, task or note. An
 * action lives in the toolbar, not in the tab bar. Settings has nothing to
 * add, so the button is left off there.
 */
export const CreateMenu = ({
  floating = false,
}: {
  /** On the website pages it is the round button in the corner instead. */
  floating?: boolean;
}) => {
  const translate = useTranslate();
  const contact_id = useMatch("/contacts/:id/*")?.params.id;
  const onSettings = useMatch("/settings/*") != null;
  const [appointmentOpen, setAppointmentOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [contactCreateOpen, setContactCreateOpen] = useState(false);
  const [noteCreateOpen, setNoteCreateOpen] = useState(false);
  const [taskCreateOpen, setTaskCreateOpen] = useState(false);
  const navigate = useNavigate();

  if (onSettings) return null;
  return (
    <>
      {appointmentOpen ? (
        <AppointmentCreateDialog
          open={appointmentOpen}
          onOpenChange={setAppointmentOpen}
          defaults={{ day: shopDayKey(new Date()), contact_id }}
        />
      ) : null}
      <ContactCreateSheet
        open={contactCreateOpen}
        onOpenChange={setContactCreateOpen}
      />
      <NoteCreateSheet
        open={noteCreateOpen}
        onOpenChange={setNoteCreateOpen}
        contact_id={contact_id}
      />
      <TaskCreateSheet
        open={taskCreateOpen}
        onOpenChange={setTaskCreateOpen}
        contact_id={contact_id}
      />
      <button
        type="button"
        onClick={() => setSheetOpen(true)}
        aria-label="New customer, job, appointment, task or note"
        className={floating ? "site-create" : "ios-bar-button"}
      >
        <Plus className="size-7" strokeWidth={2.25} />
        {floating ? <span>Add new</span> : null}
      </button>
      <ActionSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title="New"
        actions={[
          {
            label: translate("resources.contacts.forcedCaseName"),
            icon: Users,
            onSelect: () => setContactCreateOpen(true),
          },
          {
            label: translate("resources.deals.forcedCaseName", { _: "Job" }),
            icon: KanbanSquare,
            onSelect: () => navigate("/deals/create"),
          },
          {
            label: "Appointment",
            icon: CalendarPlus,
            onSelect: () => setAppointmentOpen(true),
          },
          {
            label: translate("resources.tasks.forcedCaseName"),
            icon: ListTodo,
            onSelect: () => setTaskCreateOpen(true),
          },
          {
            label: translate("resources.notes.forcedCaseName"),
            icon: StickyNote,
            onSelect: () => setNoteCreateOpen(true),
          },
        ]}
      />
    </>
  );
};
