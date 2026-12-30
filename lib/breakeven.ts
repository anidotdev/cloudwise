import { ON_PREMISE } from "./config.ts";
import type { EstimateResult } from "./estimate.ts";

export interface BreakEvenResult {
  comparable: boolean;
  servers: number;
  upfront: number;
  horizonMonths: number;
  cloudOption: string | null;
  monthlyCloud: number;
  cloudAtHorizon: number;
  breakEvenMonth: number | null; // null when it never crosses within the horizon
}

const round2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

// shortcut: compares cheapest eligible cloud spend with on-premise upfront cash only; add the Rs 3,000/server monthly run cost for a full TCO view.
export function computeBreakEven(result: EstimateResult): BreakEvenResult {
  const servers = result.options.onPremise.instances ?? 0;
  const upfront = round2(servers * ON_PREMISE.serverCost);
  const horizonMonths = ON_PREMISE.amortiseMonths;

  if (result.cheapest === "onPremise") {
    return {
      comparable: false,
      servers,
      upfront,
      horizonMonths,
      cloudOption: null,
      monthlyCloud: 0,
      cloudAtHorizon: 0,
      breakEvenMonth: null,
    };
  }

  const cloud = result.options[result.cheapest];
  const monthlyCloud = cloud.total;
  const cloudAtHorizon = round2(monthlyCloud * horizonMonths);
  const crossing =
    monthlyCloud > 0 && upfront > 0 ? Math.ceil(upfront / monthlyCloud) : null;
  const breakEvenMonth =
    crossing !== null && crossing <= horizonMonths ? crossing : null;

  return {
    comparable: true,
    servers,
    upfront,
    horizonMonths,
    cloudOption: cloud.label,
    monthlyCloud,
    cloudAtHorizon,
    breakEvenMonth,
  };
}
