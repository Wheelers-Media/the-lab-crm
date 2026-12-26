// Emails a shopper once when they reached the parts checkout, left their email
// and did not pay. Called every 15 minutes by pg_cron (migration
// 20261226210000_cart_followup.sql). It needs no login: it takes no input, and
// each cart is claimed in automation_log before its email goes out, so a stray
// or repeated call sends nothing twice.
//
// Function secrets:
//   RESEND_API_KEY   needed to send; shared with booking_followup
//   CART_FOLLOWUP    optional: "off" stops the emails
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { supabaseAdmin } from "../_shared/supabaseAdmin.ts";
import { isSendingTime } from "../_shared/lab/bookingFollowup.ts";
import {
  CART_FROM,
  CART_QUIET_DAYS,
  CART_RULE,
  type Cart,
  cartEmail,
  dueCarts,
} from "../_shared/lab/cartFollowup.ts";
import { SHOP_ACCOUNT_EMAIL } from "../_shared/lab/crm.ts";
import { sendEmail } from "../_shared/lab/resend.ts";

const DAY_MS = 86_400_000;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const rows = async <T>(
  query: PromiseLike<{ data: unknown; error: { message: string } | null }>,
): Promise<T[]> => {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as T[];
};

/** Marks a cart as emailed; false when it already was. */
const claim = async (cartId: number): Promise<boolean> =>
  (
    await rows<{ id: number }>(
      supabaseAdmin
        .from("automation_log")
        .upsert(
          { rule: CART_RULE, subject_id: cartId },
          { onConflict: "rule,subject_id", ignoreDuplicates: true },
        )
        .select("id"),
    )
  ).length > 0;

const release = (cartId: number) =>
  supabaseAdmin
    .from("automation_log")
    .delete()
    .match({ rule: CART_RULE, subject_id: cartId });

const loadDue = async (now: Date): Promise<Cart[]> => {
  const since = new Date(now.getTime() - CART_QUIET_DAYS * DAY_MS);
  const [carts, emailed, staff, orders] = await Promise.all([
    rows<Cart>(
      supabaseAdmin
        .from("shopify_checkouts")
        .select(
          "id, contact_id, email, customer_name, total, recovery_url, completed_at, checkout_updated_at",
        )
        .gte("checkout_updated_at", since.toISOString()),
    ),
    rows<{ subject_id: number }>(
      supabaseAdmin
        .from("automation_log")
        .select("subject_id")
        .eq("rule", CART_RULE)
        .gte("created_at", since.toISOString()),
    ),
    rows<{ email: string | null }>(supabaseAdmin.from("sales").select("email")),
    rows<{ contact_id: number }>(
      supabaseAdmin
        .from("orders")
        .select("contact_id")
        .not("contact_id", "is", null)
        .is("cancelled_at", null)
        .gte("ordered_at", since.toISOString()),
    ),
  ]);
  return dueCarts({
    carts,
    emailedIds: new Set(emailed.map((e) => e.subject_id)),
    staffEmails: new Set(
      [SHOP_ACCOUNT_EMAIL, ...staff.map((s) => s.email ?? "")].map((e) =>
        e.trim().toLowerCase(),
      ),
    ),
    paidContactIds: new Set(orders.map((o) => o.contact_id)),
    now,
  });
};

const run = async (key: string, now: Date): Promise<number> => {
  let sent = 0;
  for (const cart of await loadDue(now)) {
    if (!(await claim(cart.id))) continue;
    try {
      await sendEmail({
        key,
        from: CART_FROM,
        to: cart.email!.trim(),
        idempotencyKey: `${CART_RULE}-${cart.id}`,
        email: cartEmail({
          customer_name: cart.customer_name,
          recovery_url: cart.recovery_url!,
        }),
      });
      sent += 1;
    } catch (error) {
      await release(cart.id);
      console.error(
        "cart_followup failed",
        cart.id,
        error instanceof Error ? error.message : String(error),
      );
    }
  }
  return sent;
};

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const key = Deno.env.get("RESEND_API_KEY");
  if (Deno.env.get("CART_FOLLOWUP") === "off" || !key)
    return json({ ok: true, off: true });
  const now = new Date();
  if (!isSendingTime(now)) return json({ ok: true, sent: 0 });
  try {
    return json({ ok: true, sent: await run(key, now) });
  } catch (error) {
    console.error(
      "cart_followup failed",
      error instanceof Error ? error.message : String(error),
    );
    return json({ error: "Follow-up failed" }, 500);
  }
});
