import { useRef, useState } from "react";
import { Link, useLocation } from "react-router";

import { Count } from "./Count";
import { type CreateKind, useCreate } from "./createContext";
import { BOUTIQUE, PARTS, photoUrl } from "./services";
import { Plus } from "lucide-react";
import { ActionSheet } from "../misc/ActionSheet";
import { SearchIcon } from "./siteIcons";
import { useIsTabbed } from "./useIsTabbed";
import { NavMenu, ServicePanel, ToolPanel } from "./SiteMenus";
import {
  ABOUT_LINKS,
  CONTACT_LINKS,
  isCurrent,
  navGroupOf,
  QUICK_LINKS,
} from "./siteNav";
import { SiteSearch } from "./SiteSearch";
import { useHeaderMotion } from "./useHeaderMotion";
import { useNavMenus } from "./useNavMenus";
import { useOpenIntake } from "./useOpenIntake";
import { useQuickCounts } from "./useQuickCounts";

const NEW: Array<{ kind: CreateKind; label: string }> = [
  { kind: "customer", label: "Customer" },
  { kind: "booking", label: "Booking" },
  { kind: "job", label: "Job" },
  { kind: "task", label: "Task" },
  { kind: "note", label: "Note" },
];

/** The website's header from the owner's side: one bar, everything in it. */
export const SiteHeader = () => {
  const { pathname } = useLocation();
  const isTabbed = useIsTabbed();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const counts = useQuickCounts();
  const onIntake = useOpenIntake();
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
            <NavMenu
              id="boutique"
              label="The Boutique"
              current={group === "boutique"}
              state={menu("boutique")}
            >
              <ServicePanel
                to="/boutique"
                title="The Boutique"
                services={BOUTIQUE}
                onPick={close}
              />
            </NavMenu>
            <NavMenu
              id="store"
              label="The Performance Shop"
              current={group === "store"}
              state={menu("store")}
            >
              <ServicePanel
                to="/store"
                title="The Performance Shop"
                services={PARTS}
                onPick={close}
              />
            </NavMenu>
            <Link
              className="site-nav-link"
              to="/gridiron"
              aria-current={group === "gridiron" ? "page" : undefined}
            >
              Gridiron
            </Link>
            <NavMenu
              id="about"
              label="About"
              current={group === "about"}
              state={menu("about")}
            >
              <ToolPanel
                account
                links={ABOUT_LINKS}
                counts={counts}
                onPick={close}
              />
            </NavMenu>
            <NavMenu
              id="contact"
              label="Contact"
              current={group === "contact"}
              state={menu("contact")}
            >
              <ToolPanel links={CONTACT_LINKS} counts={counts} onPick={close} />
            </NavMenu>
          </nav>
          <div className="site-actions">
            <nav className="lab-daily" aria-label="Most used">
              {QUICK_LINKS.map((link) => {
                const { to, label, Icon, count } = link;
                return (
                  <Link
                    key={label}
                    to={to}
                    title={label}
                    onClick={onIntake(link)}
                    aria-current={isCurrent(to, pathname) ? "page" : undefined}
                  >
                    {Icon ? <Icon aria-hidden="true" /> : null}
                    <span>{label}</span>
                    <Count value={counts[count]} />
                  </Link>
                );
              })}
            </nav>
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
