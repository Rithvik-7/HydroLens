import type { PlanningInputs } from "./hydrology";
import type { FinanceInputs } from "./finance";

export function stormBalance(inputs: PlanningInputs, depth: number, startingPercent: number) {
  const start = inputs.tank * startingPercent / 100;
  const runoff = depth * inputs.area * inputs.runoff * inputs.efficiency;
  const captured = Math.min(runoff, inputs.tank - start);
  return { start, runoff, captured, overflow: runoff - captured, end: start + captured };
}

export function drySpell(stored: number, dailyDemand: number, days: number) {
  const demand = days * dailyDemand;
  const used = Math.min(stored, demand);
  return { used, remaining: stored - used, shortfall: demand - used };
}

/** Flat tariff per kL that brings simple cumulative cash to zero by this year. */
export function breakEvenTariff(costs: FinanceInputs, replacedLitres: number, years: number) {
  const upfront = Math.max(0, costs.installation - costs.grant);
  const rebates = costs.rebate * Math.min(costs.rebateYears ?? years, years);
  const total = Math.max(0, upfront + costs.maintenance * years - rebates);
  if (total === 0) return 0;
  return replacedLitres > 0 ? total / (replacedLitres / 1000 * years) : null;
}

export function landingRoofArea(value: string | null) {
  if (!value || !/^\d+$/.test(value)) return null;
  const area = Number(value);
  return area >= 20 && area <= 400 && area % 5 === 0 ? area : null;
}
