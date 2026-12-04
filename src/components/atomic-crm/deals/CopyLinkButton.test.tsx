import { render } from "vitest-browser-react";
import { page } from "vitest/browser";

import { buildContact, buildDeal, StoryWrapper } from "@/test/StoryWrapper";

import { CopyLinkButton } from "./CopyLinkButton";

const deal = buildDeal({
  id: 5,
  name: "Custom Tuning - 2014 Ford F350",
  stage: "intake",
  contact_ids: [1],
});

const renderButton = () =>
  render(
    <StoryWrapper
      data={{
        contacts: [buildContact({ id: 1, first_name: "Blake", last_name: "" })],
        deals: [deal],
      }}
    >
      <CopyLinkButton deal={deal} />
    </StoryWrapper>,
  );

describe("CopyLinkButton", () => {
  const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  const setClipboard = (value: unknown) =>
    Object.defineProperty(navigator, "clipboard", {
      value,
      configurable: true,
    });

  afterEach(() => {
    if (original) Object.defineProperty(navigator, "clipboard", original);
    else delete (navigator as unknown as Record<string, unknown>).clipboard;
  });

  it("copies the job's link and says so", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard({ writeText });
    await renderButton();

    await page.getByRole("button", { name: "Copy link" }).click();

    await expect
      .element(page.getByRole("button", { name: "Copied" }))
      .toBeVisible();
    const link = new URL(writeText.mock.calls[0][0]);
    expect(link.pathname).toBe("/api/job");
    expect(link.searchParams.get("id")).toBe("5");
    expect(link.searchParams.get("t")).toContain(
      "Custom Tuning - 2014 Ford F350",
    );
  });

  it("shows the link when it cannot be copied", async () => {
    setClipboard({ writeText: vi.fn().mockRejectedValue(new Error("denied")) });
    await renderButton();

    await page.getByRole("button", { name: "Copy link" }).click();

    await expect
      .element(
        page.getByText(/Could not copy\. The link is .*\/api\/job\?id=5/),
      )
      .toBeVisible();
  });
});
