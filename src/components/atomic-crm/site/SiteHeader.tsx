import { ListTodo, Plus } from "lucide-react";
import { useRef, useState } from "react";
import { Link, useLocation } from "react-router";

import { ActionSheet } from "../misc/ActionSheet";
import { AccountMenu } from "./AccountMenu";
import { Count } from "./Count";
import { type CreateKind, useCreate } from "./createContext";
import { photoUrl } from "./services";
import { SearchIcon } from "./siteIcons";
import { NavMenu, NumbersPanel, PageLinks } from "./SiteMenus";
import { isCurrent, NAV, navGroupOf } from "./siteNav";
import { SiteSearch } from "./SiteSearch";
import { useHeaderMotion } from "./useHeaderMotion";
import { useIsTabbed } from "./useIsTabbed";
import { useNavMenus } from "./useNavMenus";
import { useQuickCounts } from "./useQuickCounts";

const NEW: Array<{ kind: CreateKind; label: string }> = [
  { kind: "customer", label: "Customer" },
  { kind: "booking", label: "Booking" },
  { kind: "job", label: "Job" },
  { kind: "task", label: "Task" },
  { kind: "note", label: "Note" },
];

/** One bar: the five places the shop works in, then the tools. */
export const SiteHeader = () => {
  const { pathname } = useLocation();
  const isTabbed = useIsTabbed();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const counts = useQuickCounts();
  const create = useCreate();
  const group = navGroupOf(pathname);
  const { menu, close } = useNavMenus();
  useHeaderMotion(ref, !isTabbed);
  const add = menu("add");

  return (
    <div className="site-scope contents">
      <header className="site-header" id="site-header" ref={ref}>
        <div className="site-bar site-wrap">
          <Link className="site-logo" to="/" aria-label="THE LAB home">
            <img
              src={photoUrl("LAB-LOGO-sm.png")}
              alt="THE LAB"
              width="68"
              height="34"
            />
          </Link>
          <nav className="site-nav" aria-label="Primary">
            {NAV.map((g) => (
              <NavMenu
                key={g.id}
                group={g}
                current={group === g.id}
                counts={counts}
                state={menu(g.id)}
              >
                {g.id === "numbers" ? (
                  <NumbersPanel group={g} counts={counts} onPick={close} />
                ) : (
                  <PageLinks links={g.links} counts={counts} onPick={close} />
                )}
              </NavMenu>
            ))}
          </nav>
          <div className="site-actions">
            <Link
              to="/tasks"
              className="site-icon lab-tasks"
              aria-label={`Tasks, ${counts.tasks ?? 0} due`}
              aria-current={isCurrent("/tasks", pathname) ? "page" : undefined}
            >
              <ListTodo aria-hidden="true" />
              <Count value={counts.tasks} />
            </Link>
            <button
              type="button"
              className="site-icon"
              aria-label="Find an order, customer or job"
              onClick={() => setSearchOpen(true)}
            >
              <SearchIcon />
            </button>
            {isTabbed ? (
              <button
                type="button"
                className="site-icon lab-add-icon"
                aria-label="Add new"
                onClick={() => setSheetOpen(true)}
              >
                <Plus aria-hidden="true" />
              </button>
            ) : (
              <>
                <div className="lab-add" data-nav-menu>
                  <button
                    type="button"
                    id="nav-add"
                    className="site-book"
                    aria-expanded={add.isOpen}
                    aria-controls="panel-add"
                    onClick={add.onToggle}
                  >
                    Add new
                  </button>
                  {add.isOpen ? (
                    <div id="panel-add" className="lab-add-menu">
                      {NEW.map(({ kind, label }) => (
                        <button
                          key={kind}
                          type="button"
                          onClick={() => {
                            close();
                            create(kind);
                          }}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
                <AccountMenu state={menu("account")} onPick={close} />
              </>
            )}
          </div>
        </div>
      </header>
      {searchOpen ? <SiteSearch onClose={() => setSearchOpen(false)} /> : null}
      <ActionSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title="Add new"
        actions={NEW.map(({ kind, label }) => ({
          label,
          onSelect: () => create(kind),
        }))}
      />
    </div>
  );
};
