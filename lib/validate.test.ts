import test from "node:test";
import assert from "node:assert/strict";
import { TEMPLATES } from "./config.ts";
import {
  MAX_INPUT,
  MAX_SCENARIO_NAME,
  validateInput,
  validateScenario,
} from "./validate.ts";

const valid = TEMPLATES[0].input;

function expectError(body: unknown, pattern: RegExp) {
  const result = validateInput(body);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.match(result.error, pattern);
  }
}

test("validation accepts a valid scenario and defaults missing flags to false", () => {
  const { rps, users, storage, out } = valid;
  const result = validateInput({ rps, users, storage, out });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.deepEqual(result.input, {
      rps,
      users,
      storage,
      out,
      osControl: false,
      onCampus: false,
      shared: false,
    });
  }
});

test("validation keeps true flags and accepts zero values", () => {
  const result = validateInput({
    rps: Array(24).fill(0),
    users: 0,
    storage: 0,
    out: 0,
    osControl: true,
    onCampus: true,
    shared: true,
  });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.input.osControl, true);
    assert.equal(result.input.onCampus, true);
    assert.equal(result.input.shared, true);
  }
});

test("validation rejects non-object bodies", () => {
  for (const body of [null, [], "text", 42]) {
    expectError(body, /JSON object/);
  }
});

test("validation rejects missing, short or long rps arrays", () => {
  expectError({ ...valid, rps: undefined }, /rps must be an array of 24 numbers/);
  expectError({ ...valid, rps: valid.rps.slice(0, 23) }, /exactly 24 hourly values \(received 23\)/);
  expectError({ ...valid, rps: [...valid.rps, 10] }, /received 25/);
});

test("validation rejects negative or non-numeric rps values with the hour index", () => {
  const negative = [...valid.rps];
  negative[8] = -1;
  expectError({ ...valid, rps: negative }, /rps\[8\] must be a non-negative number/);

  const text = [...valid.rps];
  text[3] = "20" as unknown as number;
  expectError({ ...valid, rps: text }, /rps\[3\] must be a non-negative number/);
});

test("validation rejects negative or non-numeric users, storage and out", () => {
  expectError({ ...valid, users: -1 }, /users must be a non-negative number/);
  expectError({ ...valid, users: "200" }, /users must be a non-negative number/);
  expectError({ ...valid, storage: -0.5 }, /storage must be a non-negative number/);
  expectError({ ...valid, out: undefined }, /out must be a non-negative number/);
});

test("validation rejects non-boolean flags", () => {
  expectError({ ...valid, osControl: "true" }, /osControl must be true or false/);
  expectError({ ...valid, onCampus: 1 }, /onCampus must be true or false/);
  expectError({ ...valid, shared: null }, /shared must be true or false/);
});

test("validation accepts values at the upper limit and rejects anything above it", () => {
  const atLimit = validateInput({
    rps: Array(24).fill(MAX_INPUT),
    users: MAX_INPUT,
    storage: MAX_INPUT,
    out: MAX_INPUT,
  });
  assert.equal(atLimit.ok, true);

  const hugeRps = [...valid.rps];
  hugeRps[5] = MAX_INPUT + 1;
  expectError({ ...valid, rps: hugeRps }, /rps\[5\] must be a non-negative number up to 1000000/);
  expectError({ ...valid, users: MAX_INPUT + 1 }, /users must be a non-negative number up to 1000000/);
  expectError({ ...valid, storage: MAX_INPUT + 1 }, /storage must be a non-negative number up to 1000000/);
  expectError({ ...valid, out: Number.MAX_VALUE }, /out must be a non-negative number up to 1000000/);
});

test("scenario validation trims the name and accepts a valid input", () => {
  const result = validateScenario({ name: "  College ERP  ", input: valid });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.name, "College ERP");
    assert.deepEqual(result.input, valid);
  }
});

test("scenario validation rejects missing, blank, long or non-text names", () => {
  expectScenarioError({ input: valid }, /name must be text between 1 and 80 characters/);
  expectScenarioError({ name: "   ", input: valid }, /name must be text/);
  expectScenarioError({ name: 42, input: valid }, /name must be text/);
  expectScenarioError(
    { name: "x".repeat(MAX_SCENARIO_NAME + 1), input: valid },
    /name must be text between 1 and 80 characters/,
  );
});

test("scenario validation rejects a bad input and names the input field", () => {
  expectScenarioError({ name: "Bad", input: { ...valid, users: -1 } }, /^input: users must be a non-negative number/);
  expectScenarioError({ name: "Bad", input: null }, /^input: Request body must be a JSON object/);
  expectScenarioError(null, /Request body must be a JSON object/);
});

function expectScenarioError(body: unknown, pattern: RegExp) {
  const result = validateScenario(body);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.match(result.error, pattern);
  }
}
