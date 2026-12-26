// Sends one email through Resend. Replies go to the shop inbox.
import { SHOP_ACCOUNT_EMAIL } from "./crm.ts";

export type OutgoingEmail = { subject: string; text: string; html: string };

/** Throws when the email was not taken, so the caller can try again later. */
export const sendEmail = async (input: {
  key: string;
  from: string;
  to: string;
  /** Resend drops a repeat of the same key, so a retry cannot double up */
  idempotencyKey: string;
  email: OutgoingEmail;
}): Promise<void> => {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.key}`,
      "Content-Type": "application/json",
      "Idempotency-Key": input.idempotencyKey,
    },
    body: JSON.stringify({
      from: input.from,
      to: [input.to],
      reply_to: SHOP_ACCOUNT_EMAIL,
      ...input.email,
    }),
  });
  if (!res.ok)
    throw new Error(
      `Resend ${res.status}: ${(await res.text()).slice(0, 300)}`,
    );
};
