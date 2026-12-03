/**
 * The link to a job's intake (the deal window: request, notes, vehicle and the
 * Build quote button), and the text that goes with it when it is sent to Eric.
 */

/** "https://crm.example.com/#/deals/42/show" for the app the user is on */
export const intakeUrl = (
  dealId: string | number,
  location: Pick<Location, "origin" | "pathname"> = window.location,
): string => `${location.origin}${location.pathname}#/deals/${dealId}/show`;

/** "Quote intake for Sam Smith: Tuning - 2021 Ram 3500" */
export const intakeMessage = (dealName: string, customer?: string): string => {
  const who = customer?.trim();
  return who
    ? `Quote intake for ${who}: ${dealName}`
    : `Quote intake: ${dealName}`;
};
