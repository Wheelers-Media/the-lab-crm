import { render } from "vitest-browser-react";
import { page } from "vitest/browser";

import { StoryWrapper } from "@/test/StoryWrapper";

import { CopyLinkButton } from "./CopyLinkButton";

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
    await render(
      <StoryWrapper>
        <CopyLinkButton dealId={5} />
      </StoryWrapper>,
    );

    await page.getByRole("button", { name: "Copy link" }).click();

    await expect
      .element(page.getByRole("button", { name: "Copied" }))
      .toBeVisible();
    expect(writeText).toHaveBeenCalledWith(
      `${window.location.origin}${window.location.pathname}#/deals/5/show`,
    );
  });

  it("shows the link when it cannot be copied", async () => {
    setClipboard({ writeText: vi.fn().mockRejectedValue(new Error("denied")) });
    await render(
      <StoryWrapper>
        <CopyLinkButton dealId={5} />
      </StoryWrapper>,
    );

    await page.getByRole("button", { name: "Copy link" }).click();

    await expect
      .element(
        page.getByText(/Could not copy\. The link is .*#\/deals\/5\/show/),
      )
      .toBeVisible();
  });
});
