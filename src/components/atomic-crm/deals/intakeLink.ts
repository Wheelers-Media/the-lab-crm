/**
 * Links to a job's window (request, notes, vehicle and the Build quote
 * button), to paste in a text to Eric.
 *
 * The copied link goes through /api/job, which serves a tiny page whose
 * preview (the card Messages shows) carries the title passed in the link,
 * then sends the browser on to the job. The page reads nothing from the CRM:
 * it only repeats what is already in the link.
 */

const MAX_TITLE_LENGTH = 120;
const JOB_ID = /^\d{1,12}$/;
const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/** "Blake - Custom Tuning - 2014 Ford F350", leaving out an email used as a name */
export const previewTitle = (dealName: string, customer?: string): string => {
  const name = (customer ?? "")
    .split(/\s+/)
    .filter((part) => part && !part.includes("@"))
    .join(" ");
  return (name ? `${name} - ${dealName}` : dealName).slice(0, MAX_TITLE_LENGTH);
};

/** The link to copy: shows the title in the preview, opens the job */
export const previewLink = (
  dealId: string | number,
  title: string,
  location: Pick<Location, "origin"> = window.location,
): string =>
  `${location.origin}/api/job?${new URLSearchParams({ id: String(dealId), t: title })}`;

const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);

/**
 * The page behind a copied link, or null when the link is not a job link.
 * Everything from the link is escaped before it goes in the page.
 */
export const previewPage = (search: URLSearchParams): string | null => {
  const id = search.get("id") ?? "";
  if (!JOB_ID.test(id)) return null;
  const title = escapeHtml(
    (search.get("t") ?? "").trim().slice(0, MAX_TITLE_LENGTH) || "Quote intake",
  );
  const target = `/#/deals/${id}/show`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
<meta property="og:title" content="${title}">
<meta property="og:description" content="Quote intake at THE LAB. Tap to open it in the CRM.">
<meta property="og:type" content="website">
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url=${target}">
</head>
<body><a href="${target}">Open the job</a></body>
</html>`;
};
