import {
  CalendarPlus,
  KanbanSquare,
  ListTodo,
  Menu,
  Plus,
  Settings,
  StickyNote,
  Users,
} from "lucide-react";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@/components/ui/drawer";
import { useTranslate } from "ra-core";
import {
  Link,
  matchPath,
  useLocation,
  useMatch,
  useNavigate,
} from "react-router";
import { ContactCreateSheet } from "../contacts/ContactCreateSheet";
import { useState } from "react";
import { NoteCreateSheet } from "../notes/NoteCreateSheet";
import { TaskCreateSheet } from "../tasks/TaskCreateSheet";
import { ActionSheet } from "../misc/ActionSheet";
import { AppointmentCreateDialog } from "../calendar/AddAppointment";
import { shopDayKey } from "../operations/shopTime";
import {
  isInGroup,
  isOnPage,
  type NavIcon,
  PHONE_MORE,
  PHONE_TABS,
} from "./navigation";
import { IosRow, IosSection } from "./ios";

export const MobileNavigation = () => {
  const { pathname } = useLocation();
  const translate = useTranslate();
  const onMorePage = PHONE_MORE.some((group) => isInGroup(group, pathname));

  return (
    <nav
      aria-label={translate("crm.navigation.label")}
      className="ios-tabbar"
    >
      {/* Tabs navigate; creating lives in the navigation bar's + button */}
      {PHONE_TABS.map((page) => (
        <NavigationButton
          key={page.to}
          href={page.to}
          Icon={page.Icon}
          label={page.label}
          isActive={isOnPage(page, pathname)}
        />
      ))}
      <MoreButton isActive={onMorePage} />
    </nav>
  );
};

/** One tab: symbol over its label, tinted with a soft capsule when selected. */
const NavigationButton = ({
  href,
  Icon,
  label,
  isActive,
}: {
  href: string;
  Icon: NavIcon;
  label: string;
  isActive: boolean;
}) => (
  <Link
    to={href}
    aria-current={isActive ? "page" : undefined}
    className="ios-tabbar-item"
  >
    <Icon strokeWidth={isActive ? 2.25 : 1.75} aria-hidden="true" />
    <span>{label}</span>
  </Link>
);

/**
 * The top bar's + button: new customer, job, appointment, task or note. An
 * action lives in the toolbar, not in the tab bar. Settings has nothing to
 * add, so the button is left off there.
 */
export const CreateMenu = () => {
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
        className="ios-bar-button"
      >
        <Plus className="size-7" strokeWidth={2.25} />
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

/**
 * Every other page, grouped the way the work is: the shop, the numbers, the
 * store, then accounts. Shown as a sheet so a page is two taps from anywhere.
 */
const MoreButton = ({ isActive }: { isActive: boolean }) => {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-current={isActive ? "page" : undefined}
        aria-haspopup="dialog"
        className="ios-tabbar-item"
      >
        <Menu strokeWidth={isActive ? 2.25 : 1.75} aria-hidden="true" />
        <span>More</span>
      </button>
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent className="data-[vaul-drawer-direction=bottom]:max-h-[90dvh]">
          <div className="ios-sheet-bar">
            <span />
            <DrawerTitle className="ios-sheet-title">More</DrawerTitle>
            <button
              type="button"
              className="ios-bar-button font-semibold"
              onClick={() => setOpen(false)}
            >
              Done
            </button>
          </div>
          <DrawerDescription className="sr-only">
            Every other part of the CRM
          </DrawerDescription>
          <nav className="overflow-y-auto px-4 pt-1 pb-[calc(env(safe-area-inset-bottom,0px)+1rem)]">
            {PHONE_MORE.map((group) => (
              <IosSection key={group.label} title={group.label} icons>
                {group.pages.map((page) => {
                  const { to, label, hint, Icon } = page;
                  const current = isOnPage(page, pathname);
                  return (
                    <IosRow
                      key={to}
                      Icon={Icon}
                      iconTint={current}
                      current={current}
                      title={label}
                      subtitle={hint}
                      onClick={() => {
                        setOpen(false);
                        navigate(to);
                      }}
                    />
                  );
                })}
              </IosSection>
            ))}
          </nav>
        </DrawerContent>
      </Drawer>
    </>
  );
};

export const SettingsButton = () => {
  const translate = useTranslate();
  const location = useLocation();
  const isActive = !!matchPath("/settings", location.pathname);

  return (
    <NavigationButton
      href="/settings"
      Icon={Settings}
      label={translate("crm.settings.title")}
      isActive={isActive}
    />
  );
};
