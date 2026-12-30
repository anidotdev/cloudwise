// Every rate, rule parameter, template and assumption lives here.

export interface ScenarioInput {
  rps: number[]; // 24 hourly request rates
  users: number;
  storage: number; // GB
  out: number; // GB data out per month
  osControl: boolean;
  onCampus: boolean;
  shared: boolean;
}

export const UTILISATION = 0.7;
export const MIN_INSTANCES = 1;
export const SCALE_UP_DELAY_HOURS = 1;
export const HOURS_PER_DAY = 24;
export const DAYS_PER_MONTH = 30;
export const HOURS_PER_MONTH = HOURS_PER_DAY * DAYS_PER_MONTH;
export const STORAGE_RATE = 2; // ₹ per GB-month
export const TRANSFER_RATE = 5; // ₹ per GB data out
export const RESERVED_DISCOUNT = 0.4;

export type VmSize = "Small" | "Medium" | "Large";

export interface VmSpec {
  name: VmSize;
  hourlyRate: number; // ₹ per instance-hour
  capacityRps: number; // raw req/s; utilisation is applied in the formula
}

export const IAAS_VMS: VmSpec[] = [
  { name: "Small", hourlyRate: 4, capacityRps: 100 },
  { name: "Medium", hourlyRate: 8, capacityRps: 200 },
  { name: "Large", hourlyRate: 16, capacityRps: 400 },
];

export const PAAS = {
  name: "PaaS",
  hourlyRate: 6,
  capacityRps: 150,
  scaleStep: 1, // adds one instance per hour
};

export const SAAS = {
  name: "SaaS",
  perUserMonth: 150,
};

export const ON_PREMISE = {
  name: "On-premise",
  capacityRps: 280, // VM Large (400 req/s) at 70% utilisation
  serverCost: 240000,
  amortiseMonths: 36,
  monthlyRunPerServer: 3000,
};

export const OPTION_IDS = [
  "onDemand",
  "reserved",
  "paas",
  "saas",
  "onPremise",
] as const;

export type OptionId = (typeof OPTION_IDS)[number];
export type PlanId = OptionId | "mixed";

export const PLANS: Record<PlanId, { label: string; publicOnly: boolean }> = {
  onDemand: { label: "On-demand", publicOnly: true },
  reserved: { label: "Reserved", publicOnly: true },
  paas: { label: "PaaS", publicOnly: true },
  saas: { label: "SaaS", publicOnly: true },
  onPremise: { label: "On-premise", publicOnly: false },
  mixed: { label: "Mixed", publicOnly: true },
};

export const ASSUMPTIONS = {
  storageAndTransfer: {
    onDemand: true,
    reserved: true,
    paas: true,
    mixed: true,
    saas: false,
    onPremise: false,
  } satisfies Record<PlanId, boolean>,
  billFromHourOrdered: true,
  breachUtilisation: UTILISATION,
};

export const ASSUMPTION_NOTES = [
  `Storage (₹${STORAGE_RATE}/GB-month) and data out (₹${TRANSFER_RATE}/GB) apply to on-demand, reserved, PaaS and mixed plans, not to SaaS or on-premise.`,
  "Instances are billed from the hour they are ordered, including hours spent scaling up.",
  `A breach hour means demand is above ${UTILISATION * 100}% utilisation: ready instances are fewer than needed.`,
];

export interface Template {
  id: string;
  name: string;
  input: ScenarioInput;
}

export const TEMPLATES: Template[] = [
  {
    id: "college-erp",
    name: "College ERP",
    input: {
      rps: [
        20, 20, 20, 20, 20, 20, 20, 20,
        300, 300, 300, 300, 300, 300, 300, 300, 300, 300,
        100, 100, 100, 100, 100, 100,
      ],
      users: 200,
      storage: 50,
      out: 100,
      osControl: false,
      onCampus: false,
      shared: false,
    },
  },
  {
    id: "food-delivery",
    name: "Food delivery",
    input: {
      rps: [
        20, 16, 14, 12, 12, 16, 24, 36, 58, 72, 90, 180,
        260, 320, 280, 160, 120, 110, 140, 300, 360, 320, 220, 100,
      ],
      users: 1200,
      storage: 80,
      out: 150,
      osControl: false,
      onCampus: false,
      shared: false,
    },
  },
];
