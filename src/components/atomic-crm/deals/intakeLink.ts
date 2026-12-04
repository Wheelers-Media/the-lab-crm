/**
 * The link to a job's window (request, notes, vehicle and the Build quote
 * button), to paste in a text to Eric.
 * "https://crm.example.com/#/deals/42/show" for the app the user is on.
 */
export const intakeUrl = (
  dealId: string | number,
  location: Pick<Location, "origin" | "pathname"> = window.location,
): string => `${location.origin}${location.pathname}#/deals/${dealId}/show`;
