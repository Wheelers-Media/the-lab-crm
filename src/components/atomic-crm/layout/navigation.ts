// One map of the CRM's own pages. The website's menu (site/siteNav.ts) links to
// them by the names given here.
//
// The order follows the shop's day: what is on today (Home, Calendar, Shop
// floor), the work in progress (Jobs), the people (Customers), then the store
// and the numbers behind it.
import {
  BarChart3,
  Building2,
  CalendarDays,
  Home,
  KanbanSquare,
  LayoutDashboard,
  ListTodo,
  Package,
  Receipt,
  Star,
  Settings,
  ShoppingCart,
  Users,
  Wrench,
} from "lucide-react";
import type { ComponentType, SVGProps } from "react";

export type NavIcon = ComponentType<SVGProps<SVGSVGElement>>;

export interface NavPage {
  to: string;
  label: string;
  /** One line under the label in menus: what the page is for. */
  hint: string;
  Icon: NavIcon;
  /** Route patterns that count as being on this page. */
  match: string[];
}

export const PAGES = {
  home: {
    to: "/",
    label: "Home",
    hint: "Today's money, bookings and what needs doing",
    Icon: Home,
    match: ["/"],
  },
  calendar: {
    to: "/calendar",
    label: "Calendar",
    hint: "Drop-offs and Eric's bookings",
    Icon: CalendarDays,
    match: ["/calendar", "/appointments/*"],
  },
  shopFloor: {
    to: "/shop-floor",
    label: "Shop floor",
    hint: "In the bay, waiting on parts, ready for pickup",
    Icon: Wrench,
    match: ["/shop-floor"],
  },
  jobs: {
    to: "/deals",
    label: "Jobs",
    hint: "Requests, quotes and booked work",
    Icon: KanbanSquare,
    match: ["/deals/*", "/quotes/*"],
  },
  customers: {
    to: "/contacts",
    label: "Customers",
    hint: "Everyone who has called, booked or bought",
    Icon: Users,
    match: ["/contacts/*"],
  },
  businesses: {
    to: "/companies",
    label: "Businesses",
    hint: "Fleets and commercial accounts",
    Icon: Building2,
    match: ["/companies/*"],
  },
  tasks: {
    to: "/tasks",
    label: "Tasks",
    hint: "Follow-ups and reminders",
    Icon: ListTodo,
    match: ["/tasks/*"],
  },
  orders: {
    to: "/orders",
    label: "Orders",
    hint: "Shopify orders and deposits",
    Icon: Receipt,
    match: ["/orders/*"],
  },
  reviews: {
    to: "/reviews",
    label: "Ask for reviews",
    hint: "Recent customers to text in the evening",
    Icon: Star,
    match: ["/reviews"],
  },
  carts: {
    to: "/shopify_checkouts",
    label: "Abandoned carts",
    hint: "Call or text to recover",
    Icon: ShoppingCart,
    match: ["/shopify_checkouts/*"],
  },
  packages: {
    to: "/packages",
    label: "Packages and products",
    hint: "The Shopify catalog, prices and stock",
    Icon: Package,
    match: ["/packages/*"],
  },
  numbers: {
    to: "/numbers",
    label: "Numbers",
    hint: "Sales, trends, customers, leads and stock",
    Icon: BarChart3,
    match: ["/numbers"],
  },
  allCharts: {
    to: "/overview",
    label: "All charts",
    hint: "Goals, trends and every graph on one page",
    Icon: LayoutDashboard,
    match: ["/overview"],
  },
  settings: {
    to: "/settings",
    label: "Settings",
    hint: "Profile, team and app",
    Icon: Settings,
    match: ["/settings", "/profile", "/sales/*"],
  },
} satisfies Record<string, NavPage>;
