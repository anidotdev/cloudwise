import type { ScenarioInput } from "./config.ts";

export type Deployment = "hybrid" | "private" | "community" | "public";
export type Service = "IaaS" | "PaaS" | "SaaS";

export interface RuleContext {
  input: ScenarioInput;
  peakRps: number;
  averageRps: number;
  paasTotal: number;
  saasTotal: number;
}

export interface DecisionRule<T extends string> {
  id: string;
  condition: string;
  when: (ctx: RuleContext) => boolean;
  then: T;
  reason: (ctx: RuleContext) => string;
}

const num = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));
const money = (n: number) => `₹${num(n)}`;

// First matching rule wins. The "How we decide" page reads these same arrays.
export const DEPLOYMENT_RULES: DecisionRule<Deployment>[] = [
  {
    id: "hybrid-spike",
    condition: "Data on campus and peak ≥ 3× average",
    when: ({ input, peakRps, averageRps }) =>
      input.onCampus && peakRps >= 3 * averageRps,
    then: "hybrid",
    reason: ({ peakRps, averageRps }) =>
      `Peak ${num(peakRps)} req/s is at least 3× the ${num(averageRps)} req/s average and data stays on campus → hybrid.`,
  },
  {
    id: "private-campus",
    condition: "Data on campus",
    when: ({ input }) => input.onCampus,
    then: "private",
    reason: ({ peakRps }) =>
      `Data stays on campus (peak ${num(peakRps)} req/s) → private.`,
  },
  {
    id: "community-shared",
    condition: "Shared with other institutions",
    when: ({ input }) => input.shared,
    then: "community",
    reason: ({ peakRps }) =>
      `Shared with other institutions (peak ${num(peakRps)} req/s) → community.`,
  },
  {
    id: "public-default",
    condition: "Otherwise",
    when: () => true,
    then: "public",
    reason: ({ peakRps }) =>
      `Not on campus or shared (peak ${num(peakRps)} req/s) → public.`,
  },
];

export const SERVICE_RULES: DecisionRule<Service>[] = [
  {
    id: "iaas-os-control",
    condition: "OS control required",
    when: ({ input }) => input.osControl,
    then: "IaaS",
    reason: ({ peakRps }) =>
      `You need OS control, which rules out PaaS and SaaS (peak ${num(peakRps)} req/s) → IaaS.`,
  },
  {
    id: "iaas-campus",
    condition: "Data on campus",
    when: ({ input }) => input.onCampus,
    then: "IaaS",
    reason: ({ peakRps }) =>
      `Data stays on campus at a peak of ${num(peakRps)} req/s → IaaS.`,
  },
  {
    id: "saas-cheaper",
    condition: "SaaS total ≤ PaaS total",
    when: ({ saasTotal, paasTotal }) => saasTotal <= paasTotal,
    then: "SaaS",
    reason: ({ input, saasTotal, paasTotal }) =>
      `SaaS totals ${money(saasTotal)} for ${num(input.users)} users, no more than PaaS at ${money(paasTotal)} → SaaS.`,
  },
  {
    id: "paas-default",
    condition: "Otherwise",
    when: () => true,
    then: "PaaS",
    reason: ({ input, saasTotal, paasTotal }) =>
      `PaaS totals ${money(paasTotal)}, below SaaS at ${money(saasTotal)} for ${num(input.users)} users → PaaS.`,
  },
];

export function decide<T extends string>(
  rules: DecisionRule<T>[],
  ctx: RuleContext,
): { value: T; reason: string; ruleId: string } {
  const rule = rules.find((candidate) => candidate.when(ctx)) ?? rules[rules.length - 1];
  return { value: rule.then, reason: rule.reason(ctx), ruleId: rule.id };
}
