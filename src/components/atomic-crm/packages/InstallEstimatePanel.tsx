import { Check, Wrench } from "lucide-react";

import { Button } from "@/components/ui/button";

import type { DealPackageLine } from "../types";
import {
  hasInstall,
  installEstimateFor,
  SOLID_JOBS,
  withInstall,
} from "./installEstimateModel";
import { LABOUR_RATE } from "./quoteModel";

const money = (n: number) =>
  n.toLocaleString("en-CA", {
    style: "currency",
    currency: "CAD",
    maximumFractionDigits: 0,
  });

const hoursText = (n: number) => `${n} ${n === 1 ? "hour" : "hours"}`;

interface InstallEstimatePanelProps {
  build: string;
  lines: DealPackageLine[];
  onChange: (lines: DealPackageLine[]) => void;
}

/**
 * What installing this build costs, from past installs at the shop, and a
 * button that puts it on the quote as labour (paid at pickup). Builds with
 * fewer than SOLID_JOBS past installs still show the numbers, flagged as a
 * guide to check with Eric.
 */
export const InstallEstimatePanel = ({
  build,
  lines,
  onChange,
}: InstallEstimatePanelProps) => {
  const lookup = installEstimateFor(build, lines);
  if (lookup.status === "incomplete") return null;

  if (lookup.status === "no-data")
    return (
      <div className="flex flex-col gap-1 rounded-lg border border-dashed border-border p-3 text-sm">
        <p className="font-medium">No install estimate for this build yet</p>
        <p className="text-muted-foreground">
          The shop has no past install of this exact build to go on. Check the
          labour with Eric, then add it below.
        </p>
      </div>
    );

  const e = lookup.estimate;
  const onQuote = hasInstall(lines, build);
  const range =
    e.high - e.low < 20
      ? `about ${money(e.high)}`
      : `${money(e.low)} to ${money(e.high)}`;

  return (
    <div
      className="flex flex-col gap-3 rounded-lg border border-border p-3"
      aria-labelledby="install-estimate"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">
            Install estimate
          </p>
          <h3 id="install-estimate" className="text-sm font-semibold">
            {e.label}, {e.truck}
          </h3>
        </div>
        <span
          className={`lab-chip ${e.solid ? "lab-chip-bay" : "lab-chip-warn"}`}
        >
          {e.solid
            ? `${e.confidence} confidence`
            : `Guide only: check with Eric`}
        </span>
      </div>

      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
        <dt>
          Labour, {hoursText(e.hours)} at ${LABOUR_RATE}/h
        </dt>
        <dd className="lab-num text-right">{money(e.hours * LABOUR_RATE)}</dd>
        <dt>Shop supplies</dt>
        <dd className="lab-num text-right">{money(e.supplies)}</dd>
        {e.coolant > 0 ? (
          <>
            <dt>Coolant</dt>
            <dd className="lab-num text-right">{money(e.coolant)}</dd>
          </>
        ) : null}
        <dt className="font-semibold">Install total, paid at pickup</dt>
        <dd className="lab-num text-right font-semibold">{money(e.total)}</dd>
      </dl>

      <p className="text-xs text-muted-foreground">
        From {e.jobs} past {e.jobs === 1 ? "install" : "installs"} of this
        build: {range},{" "}
        {e.range[0] === e.range[1]
          ? hoursText(e.range[0])
          : `${e.range[0]} to ${e.range[1]} hours`}
        .
        {e.solid
          ? " Tell the customer: parts are paid now, the install is paid at pickup. Extra work found on the day is billed at the shop rate."
          : ` Fewer than ${SOLID_JOBS} past installs, so confirm the labour with Eric before sending.`}
      </p>

      <Button
        type="button"
        variant={onQuote ? "outline" : "default"}
        className="min-h-11 self-start"
        onClick={() => onChange(withInstall(lines, build, e))}
      >
        {onQuote ? <Check className="size-4" /> : <Wrench className="size-4" />}
        {onQuote
          ? "Install on quote: reset to estimate"
          : "Add install to quote"}
      </Button>
    </div>
  );
};
