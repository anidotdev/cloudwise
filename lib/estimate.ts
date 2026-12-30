import {
  ASSUMPTIONS,
  DAYS_PER_MONTH,
  HOURS_PER_DAY,
  HOURS_PER_MONTH,
  IAAS_VMS,
  MIN_INSTANCES,
  ON_PREMISE,
  OPTION_IDS,
  PAAS,
  PLANS,
  RESERVED_DISCOUNT,
  SAAS,
  SCALE_UP_DELAY_HOURS,
  STORAGE_RATE,
  TRANSFER_RATE,
  UTILISATION,
  type OptionId,
  type PlanId,
  type ScenarioInput,
  type VmSize,
  type VmSpec,
} from "./config.ts";
import {
  DEPLOYMENT_RULES,
  SERVICE_RULES,
  decide,
  type Deployment,
  type RuleContext,
  type Service,
} from "./rules.ts";

export interface ScalingTrace {
  vm?: VmSize;
  hourlyRate: number;
  needed: number[];
  running: number[]; // billed
  serving: number[]; // ready
  breachHours: number[];
  peakInstances: number;
  wastePct: number;
  scaledCompute: number;
  fixedPeakCompute: number;
  savedByScaling: number;
}

export interface OptionResult {
  id: PlanId;
  label: string;
  compute: number;
  storage: number;
  transfer: number;
  total: number;
  eligible: boolean;
  reason: string;
  vm?: VmSize;
  instances?: number;
}

export interface ScaledOption extends OptionResult {
  trace: ScalingTrace;
}

export interface MixedOption extends OptionResult {
  vm: VmSize;
  reserved: number;
  onDemandPeak: number;
}

export interface OptionMap {
  onDemand: ScaledOption;
  reserved: OptionResult;
  paas: ScaledOption;
  saas: OptionResult;
  onPremise: OptionResult;
}

export interface Recommendation {
  service: Service;
  deployment: Deployment;
  serviceReason: string;
  deploymentReason: string;
}

export interface EstimateResult {
  input: ScenarioInput;
  peakRps: number;
  averageRps: number;
  peakInstances: number;
  options: OptionMap;
  mixed: MixedOption;
  cheapest: OptionId;
  wastePct: number;
  savedByScaling: number;
  curves: { iaas: ScalingTrace; paas: ScalingTrace };
  recommendation: Recommendation;
}

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

export function neededInstances(
  rps: number,
  capacityRps: number,
  utilisation = UTILISATION,
): number {
  return Math.max(MIN_INSTANCES, Math.ceil(rps / (capacityRps * utilisation)));
}

// Run two identical days; keep the second day. A step of Infinity means instant IaaS scaling.
export function simulate(
  needed: number[],
  step: number,
): { running: number[]; serving: number[] } {
  const running: number[] = [];
  const serving: number[] = [];
  const history: number[] = [];
  let previousRunning = 0;

  for (let t = 0; t < HOURS_PER_DAY * 2; t++) {
    const hour = t % HOURS_PER_DAY;
    const billed = Math.min(needed[hour], previousRunning + step);
    history.push(billed);
    const ready = history[t - SCALE_UP_DELAY_HOURS] ?? 0;
    const readyNow = Math.min(needed[hour], ready);

    if (t >= HOURS_PER_DAY) {
      running.push(billed);
      serving.push(readyNow);
    }
    previousRunning = billed;
  }

  return { running, serving };
}

function makeTrace(
  needed: number[],
  step: number,
  hourlyRate: number,
  vm?: VmSize,
): ScalingTrace {
  const { running, serving } = simulate(needed, step);
  const peak = Math.max(...needed);
  const used = sum(needed);
  const fixedPeakCompute = round2(peak * HOURS_PER_MONTH * hourlyRate);
  const scaledCompute = round2(sum(running) * hourlyRate * DAYS_PER_MONTH);

  return {
    vm,
    hourlyRate,
    needed,
    running,
    serving,
    breachHours: serving.flatMap((ready, hour) => (ready < needed[hour] ? [hour] : [])),
    peakInstances: peak,
    wastePct: round2(((peak * HOURS_PER_DAY - used) / (peak * HOURS_PER_DAY)) * 100),
    scaledCompute,
    fixedPeakCompute,
    savedByScaling: round2(fixedPeakCompute - scaledCompute),
  };
}

function eligibility(plan: PlanId, input: ScenarioInput): { eligible: boolean; reason: string } {
  if (PLANS[plan].publicOnly && input.onCampus) {
    return {
      eligible: false,
      reason: "Data must stay on campus, so public-only plans are ruled out.",
    };
  }
  if (input.osControl && (plan === "paas" || plan === "saas")) {
    return {
      eligible: false,
      reason: "OS control is required, so PaaS and SaaS are ruled out.",
    };
  }
  if (plan === "onPremise") {
    return { eligible: true, reason: "Eligible: private server option." };
  }
  if (plan === "paas" || plan === "saas") {
    return { eligible: true, reason: "Eligible: no OS-control or on-campus restriction." };
  }
  return { eligible: true, reason: "Eligible: IaaS allows OS control and public hosting is allowed." };
}

function makeOption(
  plan: PlanId,
  compute: number,
  input: ScenarioInput,
  fields: Partial<OptionResult> = {},
): OptionResult {
  const chargeExtras = ASSUMPTIONS.storageAndTransfer[plan];
  const storage = chargeExtras ? round2(input.storage * STORAGE_RATE) : 0;
  const transfer = chargeExtras ? round2(input.out * TRANSFER_RATE) : 0;
  const roundedCompute = round2(compute);
  const { eligible, reason } = eligibility(plan, input);

  return {
    id: plan,
    label: PLANS[plan].label,
    compute: roundedCompute,
    storage,
    transfer,
    total: round2(roundedCompute + storage + transfer),
    eligible,
    reason,
    ...fields,
  };
}

function iaasNeeded(input: ScenarioInput, vm: VmSpec): number[] {
  return input.rps.map((rps) => neededInstances(rps, vm.capacityRps));
}

function bestMixed(input: ScenarioInput): MixedOption {
  let best = {
    vm: IAAS_VMS[0],
    reserved: 0,
    compute: Infinity,
    peak: 0,
  };

  for (const vm of IAAS_VMS) {
    const needed = iaasNeeded(input, vm);
    const peak = Math.max(...needed);
    for (let reserved = 0; reserved <= peak; reserved++) {
      const reservedCompute = reserved * HOURS_PER_MONTH * vm.hourlyRate * (1 - RESERVED_DISCOUNT);
      const burstHoursPerDay = sum(needed.map((count) => Math.max(0, count - reserved)));
      const compute = round2(reservedCompute + burstHoursPerDay * vm.hourlyRate * DAYS_PER_MONTH);
      if (compute < best.compute) {
        best = { vm, reserved, compute, peak };
      }
    }
  }

  const base = makeOption("mixed", best.compute, input);
  return {
    ...base,
    vm: best.vm.name,
    reserved: best.reserved,
    onDemandPeak: best.peak - best.reserved,
  };
}

export function estimate(input: ScenarioInput): EstimateResult {
  const peakRps = Math.max(...input.rps);
  const averageRps = sum(input.rps) / HOURS_PER_DAY;

  // On-demand IaaS: simulate all three VM sizes and keep the cheapest.
  const iaasCandidates = IAAS_VMS.map((vm) => ({
    vm,
    trace: makeTrace(iaasNeeded(input, vm), Infinity, vm.hourlyRate, vm.name),
  }));
  const iaas = iaasCandidates.reduce((best, candidate) =>
    candidate.trace.scaledCompute < best.trace.scaledCompute ? candidate : best,
  );
  const onDemand: ScaledOption = {
    ...makeOption("onDemand", iaas.trace.scaledCompute, input, {
      vm: iaas.vm.name,
      instances: iaas.trace.peakInstances,
    }),
    trace: iaas.trace,
  };

  // Reserved IaaS: reserve the peak count of the cheapest VM size, all 720 hours.
  const reservedBest = IAAS_VMS.map((vm) => {
    const peak = Math.max(...iaasNeeded(input, vm));
    return {
      vm,
      peak,
      compute: round2(peak * HOURS_PER_MONTH * vm.hourlyRate * (1 - RESERVED_DISCOUNT)),
    };
  }).reduce((best, candidate) => (candidate.compute < best.compute ? candidate : best));
  const reserved = makeOption("reserved", reservedBest.compute, input, {
    vm: reservedBest.vm.name,
    instances: reservedBest.peak,
  });

  // PaaS: one instance added per hour, so the ramp-up hour is billed but not ready.
  const paasTrace = makeTrace(
    input.rps.map((rps) => neededInstances(rps, PAAS.capacityRps)),
    PAAS.scaleStep,
    PAAS.hourlyRate,
  );
  const paas: ScaledOption = {
    ...makeOption("paas", paasTrace.scaledCompute, input, {
      instances: paasTrace.peakInstances,
    }),
    trace: paasTrace,
  };

  // SaaS: unlimited capacity, priced per user; storage and transfer are not charged.
  const saas = makeOption("saas", input.users * SAAS.perUserMonth, input);

  // On-premise: amortised server cost plus monthly running cost per server.
  const servers = Math.max(1, Math.ceil(peakRps / ON_PREMISE.capacityRps));
  const onPremisePerServer =
    ON_PREMISE.serverCost / ON_PREMISE.amortiseMonths + ON_PREMISE.monthlyRunPerServer;
  const onPremise = makeOption("onPremise", servers * onPremisePerServer, input, {
    instances: servers,
  });

  const options: OptionMap = { onDemand, reserved, paas, saas, onPremise };
  const mixed = bestMixed(input);

  const cheapest = OPTION_IDS.filter((id) => options[id].eligible).reduce((bestId, id) =>
    options[id].total < options[bestId].total ? id : bestId,
  );

  const ctx: RuleContext = {
    input,
    peakRps,
    averageRps,
    paasTotal: paas.total,
    saasTotal: saas.total,
  };
  const service = decide(SERVICE_RULES, ctx);
  const deployment = decide(DEPLOYMENT_RULES, ctx);

  return {
    input,
    peakRps,
    averageRps: round2(averageRps),
    peakInstances: iaas.trace.peakInstances,
    options,
    mixed,
    cheapest,
    wastePct: iaas.trace.wastePct,
    savedByScaling: iaas.trace.savedByScaling,
    curves: { iaas: iaas.trace, paas: paasTrace },
    recommendation: {
      service: service.value,
      deployment: deployment.value,
      serviceReason: service.reason,
      deploymentReason: deployment.reason,
    },
  };
}
