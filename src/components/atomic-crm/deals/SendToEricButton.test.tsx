import { render } from "vitest-browser-react";
import { page } from "vitest/browser";

import { buildContact, buildDeal, StoryWrapper } from "@/test/StoryWrapper";

import { SendToEricButton } from "./SendToEricButton";

const deal = buildDeal({
  id: 5,
  name: "Tuning - 2021 Ram 3500",
  stage: "intake",
  contact_ids: [1],
});

const renderButton = () =>
  render(
    <StoryWrapper
      data={{
        contacts: [
          buildContact({ id: 1, first_name: "Sam", last_name: "Smith" }),
        ],
        deals: [deal],
      }}
    >
      <SendToEricButton deal={deal} />
    </StoryWrapper>,
  );

describe("SendToEricButton", () => {
  const original = {
    share: Object.getOwnPropertyDescriptor(navigator, "share"),
    clipboard: Object.getOwnPropertyDescriptor(navigator, "clipboard"),
  };
  const setNavigator = (props: Record<string, unknown>) => {
    for (const [key, value] of Object.entries(props))
      Object.defineProperty(navigator, key, { value, configurable: true });
  };

  afterEach(() => {
    for (const [key, descriptor] of Object.entries(original)) {
      if (descriptor) Object.defineProperty(navigator, key, descriptor);
      else delete (navigator as unknown as Record<string, unknown>)[key];
    }
  });

  it("opens the share sheet with the customer, the job and the intake link", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setNavigator({ share });
    await renderButton();

    await page.getByRole("button", { name: "Send to Eric" }).click();

    await vi.waitFor(() => expect(share).toHaveBeenCalled());
    const shared = share.mock.calls[0][0];
    expect(shared.text).toMatch(/^Quote intake.*Tuning - 2021 Ram 3500$/);
    expect(shared.url).toBe(
      `${window.location.origin}${window.location.pathname}#/deals/5/show`,
    );
  });

  it("copies the text and link where there is no share sheet", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setNavigator({ share: undefined, clipboard: { writeText } });
    await renderButton();

    await page.getByRole("button", { name: "Send to Eric" }).click();

    await expect
      .element(page.getByText("Link copied. Paste it in a text to Eric."))
      .toBeVisible();
    expect(writeText.mock.calls[0][0]).toContain("#/deals/5/show");
  });
});
