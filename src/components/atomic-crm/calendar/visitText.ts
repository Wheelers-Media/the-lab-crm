import {
  formatShopDay,
  formatShopTime,
  shopDayKey,
} from "../operations/shopTime";
import { SHOP_PHONE } from "../shopfloor/messageTemplates";
import type { Appointment, Contact } from "../types";

/**
 * The text that tells a customer when they are booked in, for bookings with no
 * email on file. The belongings line matches the booking emails
 * (supabase/functions/_shared/lab/bookingNotices.ts). Null once the visit has
 * started or is no longer on.
 */
export const visitText = (
  appointment: Pick<Appointment, "start_at" | "status" | "resource">,
  contact?: Pick<Contact, "first_name"> | null,
  now: Date = new Date(),
): string | null => {
  if (appointment.status !== "booked") return null;
  if (new Date(appointment.start_at) <= now) return null;
  const name = contact?.first_name?.trim();
  const day = formatShopDay(shopDayKey(appointment.start_at), {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  return [
    `Hi${name ? ` ${name}` : ""}, you're booked in at THE LAB on ${day} at ${formatShopTime(appointment.start_at)}. We're at 10219 95 Ave, Fort St. John.`,
    appointment.resource === "detailing-bay"
      ? "Please take your personal belongings out before you drop off. If there is a lot left for us to remove, there is a $25 charge."
      : "",
    `Need to change it? Reply here or call ${SHOP_PHONE}.`,
  ]
    .filter(Boolean)
    .join("\n\n");
};
