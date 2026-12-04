// Serves the page behind a copied job link: a preview with the customer and
// service for Messages, then a redirect to the job in the CRM (login needed).
import { previewPage } from "../src/components/atomic-crm/deals/intakeLink";

export function GET(request: Request): Response {
  const page = previewPage(new URL(request.url).searchParams);
  if (!page) return new Response("Not found", { status: 404 });
  return new Response(page, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
