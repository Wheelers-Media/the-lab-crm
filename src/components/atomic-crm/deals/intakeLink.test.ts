import { previewLink, previewPage, previewTitle } from "./intakeLink";

describe("previewTitle", () => {
  it("puts the customer's name before the job", () => {
    expect(previewTitle("Custom Tuning - 2014 Ford F350", "Blake Byrge")).toBe(
      "Blake Byrge - Custom Tuning - 2014 Ford F350",
    );
  });

  it("leaves out an email used as a name", () => {
    expect(
      previewTitle("Custom Tuning - 2014 Ford F350", "blake.byrge@icloud.com"),
    ).toBe("Custom Tuning - 2014 Ford F350");
  });
});

describe("previewLink and previewPage", () => {
  const pageFor = (link: string) => previewPage(new URL(link).searchParams);

  it("shows the title in the preview and opens the job", () => {
    const link = previewLink(42, "Blake - Custom Tuning", {
      origin: "https://crm.thelabfsj.ca",
    });

    const page = pageFor(link);

    expect(link.startsWith("https://crm.thelabfsj.ca/api/job?")).toBe(true);
    expect(page).toContain(
      '<meta property="og:title" content="Blake - Custom Tuning">',
    );
    expect(page).toContain('content="0; url=/#/deals/42/show"');
  });

  it("escapes anything that would break out of the page", () => {
    const page = pageFor(
      previewLink(1, '"><script>alert(1)</script>', { origin: "https://x.ca" }),
    );

    expect(page).not.toContain("<script>");
    expect(page).toContain("&quot;&gt;&lt;script&gt;");
  });

  it("refuses a link without a job number", () => {
    expect(previewPage(new URLSearchParams({ id: "1;drop", t: "x" }))).toBe(
      null,
    );
    expect(previewPage(new URLSearchParams())).toBe(null);
  });
});
