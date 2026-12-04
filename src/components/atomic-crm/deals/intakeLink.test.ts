import { intakeUrl } from "./intakeLink";

describe("intakeUrl", () => {
  it("points at the job's window on the app the user is on", () => {
    expect(
      intakeUrl(42, { origin: "https://crm.thelabfsj.ca", pathname: "/" }),
    ).toBe("https://crm.thelabfsj.ca/#/deals/42/show");
  });

  it("keeps a sub-path the app is served from", () => {
    expect(
      intakeUrl("7", { origin: "https://example.com", pathname: "/crm/" }),
    ).toBe("https://example.com/crm/#/deals/7/show");
  });
});
