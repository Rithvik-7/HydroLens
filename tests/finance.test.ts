import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_FINANCE, estimateFinance, parseFinance } from "../lib/finance.ts";
import { localScheme, potentialSchemeBenefit, schemeSearch } from "../lib/harvesting-schemes.ts";
import { DEFAULT_INPUTS } from "../lib/hydrology.ts";
import { parseScenario } from "../lib/scenario.ts";

test("finance uses only usable rainwater that replaces paid supply", () => {
  const result = estimateFinance(100_000, {
    installation: 25_000, maintenance: 1_000, waterRate: 100, paidShare: 50,
    years: 10, grant: 5_000, rebate: 600,
  });
  assert.equal(result.replacedLitres, 50_000);
  assert.equal(result.avoidedSpend, 5_000);
  assert.deepEqual(result.baseline, { upfront: 25_000, annual: 4_000, net: 15_000, payback: 6.25, roi: 60 });
  assert.deepEqual(result.withSupport, { upfront: 20_000, annual: 4_600, net: 26_000, payback: 20_000 / 4_600, roi: 130 });
});

test("zero paid use has no water saving and a grant cannot exceed installation cost", () => {
  const result = estimateFinance(100_000, { ...DEFAULT_FINANCE, paidShare: 0, grant: 70_000 });
  assert.equal(result.appliedGrant, DEFAULT_FINANCE.installation);
  assert.equal(result.withSupport.annual, -DEFAULT_FINANCE.maintenance);
  assert.equal(result.withSupport.payback, 0);
  assert.equal(result.withSupport.roi, null);
  assert.equal(result.baseline.payback, null);
  assert.ok(result.baseline.net < 0);
});

test("finance inputs survive export while older scenarios can omit them", () => {
  const data = { schemaVersion: 1, profile: "bengaluru", inputs: DEFAULT_INPUTS };
  assert.deepEqual(parseScenario(data), data);
  assert.deepEqual(parseScenario({ ...data, finance: DEFAULT_FINANCE }).finance, DEFAULT_FINANCE);
  for (const invalid of [{ waterRate: NaN }, { paidShare: 101 }, { grant: -1 }, { years: 1.5 }]) {
    assert.throws(() => parseFinance({ ...DEFAULT_FINANCE, ...invalid }));
  }
});

test("local scheme matching and Delhi's published grant thresholds use jurisdiction and plot area", () => {
  const delhi = { name: "New Delhi", region: "National Capital Territory of Delhi", latitude: 28.6, longitude: 77.2 };
  assert.equal(localScheme(delhi)?.id, "delhi");
  assert.equal(localScheme({ ...delhi, region: "Haryana" }), undefined);
  assert.match(new URL(schemeSearch(delhi)).searchParams.get("q")!, /New Delhi.*water harvesting/i);
  assert.equal(potentialSchemeBenefit("delhi", 99, 100_000, 8_000), null);
  assert.deepEqual(potentialSchemeBenefit("delhi", 100, 30_000, 8_000), { grant: 15_000, rebate: 800 });
  assert.equal(potentialSchemeBenefit("delhi", 499.9, 100_000, 8_000)?.grant, 25_000);
  assert.equal(potentialSchemeBenefit("delhi", 500, 100_000, 8_000)?.grant, 50_000);
});

test("Pune's preview applies the single-project rebate to eligible municipal tax", () => {
  const pune = { name: "Pune", region: "Maharashtra", latitude: 18.52, longitude: 73.86 };
  assert.equal(localScheme(pune)?.id, "pune");
  const benefit = potentialSchemeBenefit("pune", 0, 45_000, 12_000);
  assert.deepEqual(benefit, { grant: 0, rebate: 600 });
  const { baseline, withSupport } = estimateFinance(80_000, { ...DEFAULT_FINANCE, ...benefit });
  assert.equal(withSupport.net - baseline.net, 600 * DEFAULT_FINANCE.years);
});
