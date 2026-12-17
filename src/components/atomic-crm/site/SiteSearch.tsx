import { useGetList } from "ra-core";
import { useEffect, useState } from "react";
import { Link } from "react-router";

import { contactName } from "../operations/format";
import { formatShopDay, shopDayKey } from "../operations/shopTime";
import { useConfigurationContext } from "../root/ConfigurationContext";
import { formatMoney, orderNet } from "../shop/shopFormat";
import type { Contact, Deal, Order } from "../types";
import { CloseIcon } from "./siteIcons";
import { ABOUT_LINKS, CONTACT_LINKS } from "./siteNav";
import { SERVICES } from "./services";

const PAGES = [
  ...SERVICES.map(({ path, name }) => ({ to: path, label: name })),
  ...CONTACT_LINKS,
  ...ABOUT_LINKS,
];
const TYPING_PAUSE_MS = 250;
const MIN_LETTERS = 2;

const usePaused = (value: string): string => {
  const [paused, setPaused] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setPaused(value), TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [value]);
  return paused;
};

/** The website's full-screen search, finding orders, customers, jobs and pages. */
export const SiteSearch = ({ onClose }: { onClose: () => void }) => {
  const [text, setText] = useState("");
  const q = usePaused(text.trim());
  const { dealStages } = useConfigurationContext();
  const options = {
    pagination: { page: 1, perPage: 6 },
    sort: { field: "id", order: "DESC" as const },
    filter: { q },
  };
  const enabled = q.length >= MIN_LETTERS;
  const contacts = useGetList<Contact>("contacts", options, { enabled });
  const deals = useGetList<Deal>("deals", options, { enabled });
  const orders = useGetList<Order>(
    "orders",
    { ...options, sort: { field: "ordered_at", order: "DESC" } },
    { enabled },
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const { overflow } = document.body.style;
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const pages = enabled
    ? PAGES.filter((p) => p.label.toLowerCase().includes(q.toLowerCase()))
    : [];
  const results = enabled
    ? [
        ...pages.map((p) => ({ to: p.to, title: p.label, detail: "Page" })),
        ...(orders.data ?? []).map((o) => ({
          to: `/orders/${o.id}/show`,
          title: `Order #${o.order_number.replace(/^#/, "")}`,
          detail: `${formatShopDay(shopDayKey(o.ordered_at), { month: "short", day: "numeric", year: "numeric" })} · ${formatMoney(orderNet(o), o.currency)}`,
        })),
        ...(contacts.data ?? []).map((c) => ({
          to: `/contacts/${c.id}/show`,
          title: contactName(c),
          detail: "Customer",
        })),
        ...(deals.data ?? []).map((d) => ({
          to: `/deals/${d.id}/show`,
          title: d.name,
          detail: `Job · ${dealStages.find((s) => s.value === d.stage)?.label ?? d.stage}`,
        })),
      ]
    : [];
  const failed = orders.error ?? contacts.error ?? deals.error;
  const searching =
    enabled && (orders.isFetching || contacts.isFetching || deals.isFetching);

  return (
    <div
      className="site-search is-open is-visible"
      role="dialog"
      aria-modal="true"
      aria-label="Search the shop"
    >
      <div className="site-search-top">
        <div className="site-search-box">
          <label className="sr-only" htmlFor="site-search-input">
            Find an order, customer or job
          </label>
          <input
            type="search"
            id="site-search-input"
            placeholder="Order number, customer, truck or service..."
            autoComplete="off"
            autoFocus
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </div>
        <button
          type="button"
          className="site-icon"
          onClick={onClose}
          aria-label="Close search"
        >
          <CloseIcon />
        </button>
      </div>
      <div className="site-search-list">
        {results.map((r) => (
          <Link
            key={r.to}
            to={r.to}
            className="site-search-item"
            onClick={onClose}
          >
            <b>{r.title}</b>
            <span>{r.detail}</span>
          </Link>
        ))}
      </div>
      <p className="site-search-hint" role="status">
        {failed
          ? "Could not search just now. Check the connection and try again."
          : searching
            ? "Searching..."
            : enabled && !results.length
              ? "Nothing found."
              : enabled
                ? ""
                : "Type an order number or a customer's name."}
      </p>
    </div>
  );
};
