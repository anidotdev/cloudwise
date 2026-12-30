import test from "node:test";
import assert from "node:assert/strict";
import { estimate } from "./estimate.ts";
import { TEMPLATES, type ScenarioInput } from "./config.ts";

// Required reference case: 20 req/s for hours 0-7, 300 for 8-17, 100 for 18-23.
const RPS = [
  20, 20, 20, 20, 20, 20, 20, 20,
  300, 300, 300, 300, 300, 300, 300, 300, 300, 300,
  100, 100, 100, 100, 100, 100,
];

const input: ScenarioInput = {
  rps: RPS,
  users: 200,
  storage: 50,
  out: 100,
  osControl: false,
  onCampus: false,
  shared: false,
};

const result = estimate(input);

test("required case: Small VM needed is 1, 5, 2", () => {
  assert.equal(result.curves.iaas.vm, "Small");
  assert.deepEqual(
    [result.curves.iaas.needed[0], result.curves.iaas.needed[8], result.curves.iaas.needed[18]],
    [1, 5, 2],
  );
});

test("required case: on-demand compute and total", () => {
  assert.equal(result.options.onDemand.compute, 8400);
  assert.equal(result.options.onDemand.total, 9000);
});

test("required case: reserved compute and total", () => {
  assert.equal(result.options.reserved.compute, 8640);
  assert.equal(result.options.reserved.total, 9240);
});

test("required case: PaaS compute and total", () => {
  assert.equal(result.options.paas.compute, 7740);
  assert.equal(result.options.paas.total, 8340);
});

test("required case: SaaS total", () => {
  assert.equal(result.options.saas.total, 30000);
});

test("required case: on-premise total", () => {
  assert.equal(result.options.onPremise.total, 19333.33);
});

test("required case: breach hours for IaaS and PaaS", () => {
  assert.deepEqual(result.curves.iaas.breachHours, [8]);
  assert.deepEqual(result.curves.paas.breachHours, [8, 9]);
});

test("required case: waste and savings from scaling", () => {
  assert.equal(result.wastePct, 41.67);
  assert.equal(result.savedByScaling, 6000);
});

test("required case: best mixed plan", () => {
  assert.equal(result.mixed.reserved, 2);
  assert.equal(result.mixed.compute, 7056);
});

test("required case: recommendation is PaaS on public", () => {
  assert.equal(result.recommendation.service, "PaaS");
  assert.equal(result.recommendation.deployment, "public");
  assert.equal(result.cheapest, "paas");
});

test("required case: reasons quote the user's numbers", () => {
  const { recommendation } = result;
  assert.match(recommendation.serviceReason, /8340/);
  assert.match(recommendation.serviceReason, /30000/);
  assert.match(recommendation.serviceReason, /200 users/);
  assert.match(recommendation.deploymentReason, /300 req\/s/);
});

test("eligibility and recommendation: OS control picks IaaS and rules out PaaS and SaaS", () => {
  const r = estimate({ ...input, osControl: true });
  assert.equal(r.options.paas.eligible, false);
  assert.equal(r.options.saas.eligible, false);
  assert.equal(r.options.onDemand.eligible, true);
  assert.equal(r.recommendation.service, "IaaS");
  assert.equal(r.cheapest, "onDemand");
});

test("eligibility and recommendation: on-campus data picks private IaaS and leaves only on-premise", () => {
  const r = estimate({ ...input, onCampus: true });
  assert.equal(r.recommendation.deployment, "private");
  assert.equal(r.recommendation.service, "IaaS");
  assert.equal(r.options.onDemand.eligible, false);
  assert.equal(r.options.reserved.eligible, false);
  assert.equal(r.options.paas.eligible, false);
  assert.equal(r.options.saas.eligible, false);
  assert.equal(r.mixed.eligible, false);
  assert.equal(r.options.onPremise.eligible, true);
  assert.equal(r.cheapest, "onPremise");
});

test("recommendation: on-campus spike of 3x average or more is hybrid", () => {
  const rps = Array(24).fill(0);
  rps[12] = 100;
  const r = estimate({ ...input, rps, onCampus: true, users: 0, storage: 0, out: 0 });
  assert.equal(r.recommendation.deployment, "hybrid");
  assert.equal(r.recommendation.service, "IaaS");
});

test("recommendation: sharing with other institutions is community", () => {
  const r = estimate({ ...input, shared: true });
  assert.equal(r.recommendation.deployment, "community");
});

test("recommendation: SaaS is chosen when its total is no more than PaaS", () => {
  const r = estimate({
    ...input,
    rps: Array(24).fill(0),
    users: 1,
    storage: 0,
    out: 0,
  });
  assert.equal(r.options.saas.total, 150);
  assert.equal(r.options.paas.total, 4320);
  assert.equal(r.recommendation.service, "SaaS");
  assert.equal(r.cheapest, "saas");
});

test("templates: both have 24 hours and different curves, users, storage and data out", () => {
  const [college, food] = TEMPLATES;
  assert.equal(college.input.rps.length, 24);
  assert.equal(food.input.rps.length, 24);
  assert.notDeepEqual(college.input.rps, food.input.rps);
  assert.notEqual(college.input.users, food.input.users);
  assert.notEqual(college.input.storage, food.input.storage);
  assert.notEqual(college.input.out, food.input.out);
});
