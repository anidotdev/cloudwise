import { HOURS_PER_DAY, type ScenarioInput } from "./config.ts";

export type ValidationResult =
  | { ok: true; input: ScenarioInput }
  | { ok: false; error: string };

// Upper bound keeps the mixed-plan search and money maths bounded on a public endpoint.
export const MAX_INPUT = 1_000_000;

const isNonNegative = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= MAX_INPUT;

// Trust boundary for the API and any saved scenario: reject bad shapes, fill optional flags as false.
export function validateInput(body: unknown): ValidationResult {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  const data = body as Record<string, unknown>;
  const { rps, users, storage, out } = data;

  if (!Array.isArray(rps)) {
    return { ok: false, error: `rps must be an array of ${HOURS_PER_DAY} numbers.` };
  }
  if (rps.length !== HOURS_PER_DAY) {
    return {
      ok: false,
      error: `rps must contain exactly ${HOURS_PER_DAY} hourly values (received ${rps.length}).`,
    };
  }

  const hourly: number[] = [];
  for (let hour = 0; hour < HOURS_PER_DAY; hour++) {
    if (!isNonNegative(rps[hour])) {
      return { ok: false, error: `rps[${hour}] must be a non-negative number up to ${MAX_INPUT}.` };
    }
    hourly.push(rps[hour]);
  }

  if (!isNonNegative(users)) {
    return { ok: false, error: `users must be a non-negative number up to ${MAX_INPUT}.` };
  }
  if (!isNonNegative(storage)) {
    return { ok: false, error: `storage must be a non-negative number up to ${MAX_INPUT}.` };
  }
  if (!isNonNegative(out)) {
    return { ok: false, error: `out must be a non-negative number up to ${MAX_INPUT}.` };
  }

  for (const flag of ["osControl", "onCampus", "shared"] as const) {
    if (data[flag] !== undefined && typeof data[flag] !== "boolean") {
      return { ok: false, error: `${flag} must be true or false.` };
    }
  }

  return {
    ok: true,
    input: {
      rps: hourly,
      users,
      storage,
      out,
      osControl: data.osControl === true,
      onCampus: data.onCampus === true,
      shared: data.shared === true,
    },
  };
}

export const MAX_SCENARIO_NAME = 80;

export type ScenarioValidationResult =
  | { ok: true; name: string; input: ScenarioInput }
  | { ok: false; error: string };

export function validateScenario(body: unknown): ScenarioValidationResult {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  const data = body as Record<string, unknown>;
  if (typeof data.name !== "string") {
    return {
      ok: false,
      error: `name must be text between 1 and ${MAX_SCENARIO_NAME} characters.`,
    };
  }

  const name = data.name.trim();
  if (name.length < 1 || name.length > MAX_SCENARIO_NAME) {
    return {
      ok: false,
      error: `name must be text between 1 and ${MAX_SCENARIO_NAME} characters.`,
    };
  }

  const parsed = validateInput(data.input);
  if (!parsed.ok) {
    return { ok: false, error: `input: ${parsed.error}` };
  }

  return { ok: true, name, input: parsed.input };
}
