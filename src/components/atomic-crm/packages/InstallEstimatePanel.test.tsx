import { useState } from "react";
import { render } from "vitest-browser-react";
import { page } from "vitest/browser";

import type { DealPackageLine } from "../types";
import { InstallEstimatePanel } from "./InstallEstimatePanel";
import { quoteTotals } from "./quoteModel";

const part = (build: string, step: string): DealPackageLine => ({
  package_id: `${build}-${step}`,
  title: `${step} part`,
  price: 1000,
  quantity: 1,
  variant_id: "v1",
  kind: "part",
  build,
  step,
});

// The panel inside a quote that keeps its lines, so the test sees what a
// person sees: the panel and the quote's pay-at-pickup total
const Quote = ({ build, steps }: { build: string; steps: string[] }) => {
  const [lines, setLines] = useState(steps.map((s) => part(build, s)));
  return (
    <>
      <InstallEstimatePanel build={build} lines={lines} onChange={setLines} />
      <p>At pickup: {quoteTotals(lines).labour}</p>
    </>
  );
};

describe("InstallEstimatePanel", () => {
  it("shows the install total and puts it on the quote as labour", async () => {
    await render(
      <Quote build="l5p-2020-2023" steps={["tune", "exhaust", "egr"]} />,
    );

    await expect.element(page.getByText("Good confidence")).toBeVisible();
    await expect.element(page.getByText("$1,697")).toBeVisible();
    await page.getByRole("button", { name: "Add install to quote" }).click();

    await expect.element(page.getByText("At pickup: 1697")).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: /Install on quote/ }))
      .toBeVisible();
  });

  it("marks a build with few past installs as a guide to check with Eric", async () => {
    await render(
      <Quote
        build="powerstroke-2023-2026"
        steps={["tune", "exhaust", "egr"]}
      />,
    );

    await expect
      .element(page.getByText("Guide only: check with Eric"))
      .toBeVisible();
  });

  it("says so when the shop has never installed the build", async () => {
    await render(
      <Quote build="l5p-2024-2026" steps={["tune", "exhaust", "egr"]} />,
    );

    await expect
      .element(page.getByText("No install estimate for this build yet"))
      .toBeVisible();
  });

  it("stays hidden until the build has a tune and an exhaust", async () => {
    await render(<Quote build="l5p-2020-2023" steps={["tune"]} />);

    await expect.element(page.getByText("At pickup: 0")).toBeVisible();
    expect(page.getByText("Install estimate").elements()).toHaveLength(0);
  });
});
