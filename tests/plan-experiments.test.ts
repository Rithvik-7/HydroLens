import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_FINANCE, estimateFinance } from "../lib/finance.ts";
import { DEFAULT_INPUTS, PLANNING_RUNOFF } from "../lib/hydrology.ts";
import { breakEvenTariff, drySpell, landingRoofArea, stormBalance } from "../lib/plan-experiments.ts";

test("a shower conserves water when tank space is limited, empty, or zero", () => {
  const inputs = { ...DEFAULT_INPUTS, area: 100, tank: 2000, runoff: PLANNING_RUNOFF, efficiency: 1 };
  assert.deepEqual(stormBalance(inputs, 15, 50), {start: 1000, runoff: 1200, captured: 1000, overflow: 200, end: 2000});
  assert.equal(stormBalance(inputs, 15, 0).captured, 1200);
  assert.equal(stormBalance(inputs, 15, 100).captured, 0);
  assert.equal(stormBalance({...inputs, tank: 0}, 15, 0).overflow, 1200);
  assert.equal(stormBalance(inputs, 0, 50).end, 1000);
});

test("dry spell draws only the water present, including when demand is zero", () => {
  assert.deepEqual(drySpell(500, 80, 7), {used: 500, remaining: 0, shortfall: 60});
  assert.deepEqual(drySpell(800, 80, 7), {used: 560, remaining: 240, shortfall: 0});
  assert.deepEqual(drySpell(800, 0, 7), {used: 0, remaining: 800, shortfall: 0});
});

test("target tariff matches the cash flow crossing at the selected horizon", () => {
  const costs = {...DEFAULT_FINANCE, grant: 2500, rebate: 550, rebateYears: 2, paidShare: 70, monthlyPaidLimit: 1};
  const months = [{month: "Jan", supplied: 2400}, {month: "Feb", supplied: 1200}];
  const estimate = estimateFinance(months, costs);
  for (const years of [1,5,10]) {
    const rate = breakEvenTariff(costs, estimate.replacedLitres, years);
    assert.notEqual(rate, null);
    assert.ok(Math.abs(estimateFinance(months, {...costs, waterRate: rate!, years}).withSupport.net) < 1e-7);
  }
  assert.equal(breakEvenTariff(costs, 0, 10), null);
  assert.equal(breakEvenTariff({...costs, grant: costs.installation, maintenance: 0}, 0, 10), 0);
});

test("landing handoff accepts only areas offered by the rain studio", () => {
  assert.equal(landingRoofArea("125"), 125);
  for (const value of [null, "", "50e1", "12", "432", "205.1", "-50"]) assert.equal(landingRoofArea(value), null);
});
