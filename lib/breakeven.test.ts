import test from "node:test";
import assert from "node:assert/strict";
import { computeBreakEven } from "./breakeven.ts";
import { estimate } from "./estimate.ts";
import type { ScenarioInput } from "./config.ts";

const rps = [
  20, 20, 20, 20, 20, 20, 20, 20,
  300, 300, 300, 300, 300, 300, 300, 300, 300, 300,
  100, 100, 100, 100, 100, 100,
];

const base: ScenarioInput = {
  rps,
  users: 200,
  storage: 50,
  out: 100,
  osControl: false,
  onCampus: false,
  shared: false,
};

test("break-even: required case never crosses within 36 months", () => {
  const b = computeBreakEven(estimate(base));
  assert.equal(b.comparable, true);
  assert.equal(b.servers, 2);
  assert.equal(b.upfront, 480000);
  assert.equal(b.cloudOption, "PaaS");
  assert.equal(b.monthlyCloud, 8340);
  assert.equal(b.cloudAtHorizon, 300240);
  assert.equal(b.breakEvenMonth, null);
});

test("break-even: steady 280 req/s load crosses upfront cash in month 35", () => {
  const steady = estimate({
    ...base,
    rps: Array(24).fill(280),
    users: 1000,
    storage: 0,
    out: 0,
  });
  const b = computeBreakEven(steady);
  assert.equal(b.comparable, true);
  assert.equal(b.cloudOption, "Reserved");
  assert.equal(b.monthlyCloud, 6912);
  assert.equal(b.breakEvenMonth, 35);
  assert.equal(b.cloudAtHorizon, 248832);
});

test("break-even: on-campus scenario has no cloud plan to compare", () => {
  const b = computeBreakEven(estimate({ ...base, onCampus: true }));
  assert.equal(b.comparable, false);
  assert.equal(b.upfront, 480000);
  assert.equal(b.breakEvenMonth, null);
  assert.equal(b.cloudOption, null);
});

test("break-even: zero-cost cloud plan never crosses a positive upfront", () => {
  const b = computeBreakEven(
    estimate({ ...base, rps: Array(24).fill(0), users: 0, storage: 0, out: 0 }),
  );
  assert.equal(b.comparable, true);
  assert.equal(b.cloudOption, "SaaS");
  assert.equal(b.monthlyCloud, 0);
  assert.equal(b.cloudAtHorizon, 0);
  assert.equal(b.breakEvenMonth, null);
});
