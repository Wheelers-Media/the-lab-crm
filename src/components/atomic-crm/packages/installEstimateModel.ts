// What a power package install costs at THE LAB, from real shop orders
// (labour, shop supplies and coolant). The numbers come from the CRM's
// install_quotes data, exported to installEstimates.json by the weekly
// install quote run, so a quote can carry the install without Eric pricing it.
import type { DealPackageLine } from "../types";
import ESTIMATES from "./installEstimates.json";
import { LABOUR_RATE } from "./quoteModel";

export interface InstallFigures {
  jobs: number;
  /** Typical labour hours for the build. */
  hours: number;
  range: [number, number];
  supplies: number;
  coolant: number;
  /** Cheapest and dearest past install (labour + supplies + coolant). */
  low: number;
  high: number;
}

type Variants = Partial<Record<"base" | "heater" | "cp4", InstallFigures>>;
interface Group {
  truck: string;
  full?: Variants;
  tune_exhaust?: Variants;
}
interface EstimateFile {
  updated: string;
  platforms: Record<string, string>;
  groups: Record<string, Group>;
}

const DATA = ESTIMATES as unknown as EstimateFile;

/** Builds with this many past installs are solid enough to quote without Eric. */
export const SOLID_JOBS = 3;

/** The step a quote's install lines sit under, inside the power package build. */
export const INSTALL_STEP = "install";

export type Confidence = "Good" | "Medium" | "Low" | "One job";

export const confidenceOf = (jobs: number): Confidence =>
  jobs >= 8 ? "Good" : jobs >= 4 ? "Medium" : jobs >= 2 ? "Low" : "One job";

export interface InstallEstimate extends InstallFigures {
  truck: string;
  /** "Full delete with grid heater", for the panel heading. */
  label: string;
  confidence: Confidence;
  /** Enough past installs to quote without checking with Eric. */
  solid: boolean;
  /** Labour at the shop rate plus supplies and coolant, at the typical hours. */
  total: number;
}

export type InstallLookup =
  | { status: "estimate"; estimate: InstallEstimate }
  /** The build has no tune yet, or no exhaust: not a package install. */
  | { status: "incomplete" }
  /** A package install, but no past install of this build to go on. */
  | { status: "no-data" };

const isDeletePipe = (line: DealPackageLine) => /delete pipe/i.test(line.title);

/**
 * The install estimate for the build on a quote. Same rules as the website's
 * builder: a tune plus an exhaust (or delete pipe) is a tune + exhaust
 * install; add an EGR delete and it is a full delete. A grid heater or a CP4
 * kit changes the job, so those builds use their own past installs.
 */
export const installEstimateFor = (
  build: string,
  lines: DealPackageLine[],
): InstallLookup => {
  const own = lines.filter((l) => l.build === build);
  const has = (step: string) => own.some((l) => l.step === step);
  const pipe = own.some((l) => l.step === "downpipe" && isDeletePipe(l));
  if (!has("tune") || !(has("exhaust") || pipe))
    return { status: "incomplete" };

  const group = DATA.groups[DATA.platforms[build]];
  const full = has("egr");
  const variants = full ? group?.full : group?.tune_exhaust;
  const variant = has("heater") ? "heater" : has("fuel") ? "cp4" : "base";
  const figures = variants?.[variant];
  if (!group || !figures) return { status: "no-data" };

  const extra =
    variant === "heater"
      ? " with grid heater"
      : variant === "cp4"
        ? " with CP4 kit"
        : "";
  return {
    status: "estimate",
    estimate: {
      ...figures,
      truck: group.truck,
      label: (full ? "Full delete" : "Tune + exhaust") + extra,
      confidence: confidenceOf(figures.jobs),
      solid: figures.jobs >= SOLID_JOBS,
      total: figures.hours * LABOUR_RATE + figures.supplies + figures.coolant,
    },
  };
};

/** The install as quote lines, all paid at pickup: labour, shop supplies, coolant. */
export const installLines = (
  build: string,
  estimate: InstallEstimate,
): DealPackageLine[] => {
  const line = (title: string, price: number, quantity = 1) => ({
    package_id: null,
    title,
    price,
    quantity,
    kind: "labour" as const,
    build,
    step: INSTALL_STEP,
  });
  return [
    line(`Install labour (${estimate.label})`, LABOUR_RATE, estimate.hours),
    line("Shop supplies", estimate.supplies),
    ...(estimate.coolant > 0 ? [line("Coolant", estimate.coolant)] : []),
  ];
};

export const hasInstall = (lines: DealPackageLine[], build: string) =>
  lines.some((l) => l.build === build && l.step === INSTALL_STEP);

/** Put the install on the quote, replacing any install lines the build had. */
export const withInstall = (
  lines: DealPackageLine[],
  build: string,
  estimate: InstallEstimate,
): DealPackageLine[] => [
  ...lines.filter((l) => !(l.build === build && l.step === INSTALL_STEP)),
  ...installLines(build, estimate),
];
