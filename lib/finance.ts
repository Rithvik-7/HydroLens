import type { MonthResult } from "./hydrology";

export const FINANCE_FIELDS = {
  installation: { label: "Installation quote", unit: "₹", min: 0, max: 100_000_000, step: 1 },
  maintenance: { label: "Annual upkeep", unit: "₹/year", min: 0, max: 1_000_000, step: 1 },
  waterRate: { label: "Marginal water cost", unit: "₹/kL", min: 0, max: 10_000, step: .01 },
  paidShare: { label: "Share replacing paid water", unit: "%", min: 0, max: 100, step: 1 },
  years: { label: "Years to compare", unit: "years", min: 1, max: 30, step: 1 },
  monthlyPaidLimit: { label: "Monthly replaceable paid water", unit: "kL", min: 0, max: 32000, step: .1 },
  discountRate: { label: "Annual discount rate", unit: "%", min: 0, max: 30, step: .1 },
  rebateYears: { label: "Years with confirmed rebate", unit: "years", min: 1, max: 30, step: 1 },
  grant: { label: "Confirmed one-time grant", unit: "₹", min: 0, max: 100_000_000, step: 1 },
  rebate: { label: "Confirmed annual rebate", unit: "₹/year", min: 0, max: 1_000_000, step: 1 },
} as const;

const requiredKeys = ["installation", "maintenance", "waterRate", "paidShare", "years", "grant", "rebate"] as const;
const optionalKeys = ["monthlyPaidLimit", "discountRate", "rebateYears"] as const;
type RequiredField = typeof requiredKeys[number];
type OptionalField = typeof optionalKeys[number];
export type FinanceInputs = Record<RequiredField, number> & Partial<Record<OptionalField, number>> & { installationMode?: "estimate" | "quote" };
export type MonthlySupply = readonly Pick<MonthResult, "month" | "supplied">[];

export const DEFAULT_FINANCE: FinanceInputs = {
  installation: 45000, maintenance: 1500, waterRate: 100,
  paidShare: 100, years: 15, grant: 0, rebate: 0, discountRate: 6,
};

export function usesExampleCosts(costs: FinanceInputs) {
  return costs.installation === DEFAULT_FINANCE.installation &&
    costs.maintenance === DEFAULT_FINANCE.maintenance && costs.waterRate === DEFAULT_FINANCE.waterRate;
}

export function parseFinance(raw: unknown): FinanceInputs {
  if (!raw || typeof raw !== "object") throw new Error("The finance assumptions are invalid.");
  const values = raw as Record<string, unknown>;
  function read(key: RequiredField | OptionalField) {
    const value = values[key];
    const { min, max, step, label } = FINANCE_FIELDS[key];
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max || (step === 1 && !Number.isInteger(value))) {
      throw new Error("Invalid finance assumption: " + label + ".");
    }
    return value;
  }
  const finance = Object.fromEntries(requiredKeys.map((key) => [key, read(key)])) as unknown as FinanceInputs;
  for (const key of optionalKeys) if (values[key] !== undefined) finance[key] = read(key);
  if(values.installationMode!==undefined){if(!["estimate","quote"].includes(String(values.installationMode)))throw Error("Invalid installation mode");finance.installationMode=values.installationMode as "estimate"|"quote";}
  return finance;
}

export type FinanceYear = { year: number; cash: number; balance: number; presentBalance: number; rebate: number };
export type CashFlow = {
  upfront: number; annual: number; net: number; npv: number; roi: number | null;
  payback: number | null; timeline: FinanceYear[];
};

export function estimateFinance(supply: MonthlySupply, inputs: FinanceInputs) {
  // The solver may evaluate tariffs above the editable UI range while finding
  // a break-even threshold. Validate physical/numeric bounds here, not UI steps.
  for(const key of [...requiredKeys,...optionalKeys]) {
    const value=inputs[key];
    if(value===undefined&&optionalKeys.includes(key as OptionalField))continue;
    if(typeof value!=="number"||!Number.isFinite(value)||value<0)throw new Error("Invalid finance assumption: "+FINANCE_FIELDS[key].label+".");
  }
  if(!Number.isInteger(inputs.years)||inputs.years<1||inputs.years>30||inputs.paidShare>100)throw new Error("Enter a whole comparison period from 1 to 30 years and a paid-water share up to 100%.");
  if(supply.some(({supplied})=>!Number.isFinite(supplied)||supplied<0))throw new Error("Water supply must contain non-negative finite litre amounts.");
  const monthlyLimit = inputs.monthlyPaidLimit === undefined ? Infinity : 1000 * inputs.monthlyPaidLimit;
  const months = supply.map(({ month, supplied }) => {
    const replaced = Math.min(supplied * inputs.paidShare / 100, monthlyLimit);
    return { month, supplied, replaced, saved: replaced / 1000 * inputs.waterRate };
  });
  const replacedLitres = months.reduce((total, month) => total + month.replaced, 0);
  const avoidedSpend = months.reduce((total, month) => total + month.saved, 0);
  const appliedGrant = Math.min(inputs.installation, inputs.grant);
  const operatingSavings = avoidedSpend - inputs.maintenance;
  const discount = (inputs.discountRate ?? 0) / 100;

  function cashFlow(upfront: number, rebate: number): CashFlow {
    const initial = upfront ? -upfront : 0;
    const timeline: FinanceYear[] = [{ year: 0, cash: initial, balance: initial, presentBalance: initial, rebate: 0 }];
    let payback: number | null = upfront === 0 ? 0 : null;
    for (let year = 1; year <= inputs.years; year++) {
      const previous = timeline[year - 1];
      const annualRebate = year <= (inputs.rebateYears ?? inputs.years) ? rebate : 0;
      const cash = operatingSavings + annualRebate;
      const nextBalance = previous.balance + cash;
      const balance = Math.abs(nextBalance) < 1e-8 ? 0 : nextBalance;
      if (previous.balance < 0 && balance >= 0) payback = Math.min(year, year - 1 - previous.balance / cash);
      if (balance < 0 && upfront > 0) payback = null;
      const presentBalance = previous.presentBalance + cash / (1 + discount) ** year;
      timeline.push({ year, cash, balance, presentBalance, rebate: annualRebate });
    }
    const final = timeline[inputs.years];
    return { upfront, annual: timeline[1].cash, net: final.balance, npv: final.presentBalance, payback,
      roi: upfront > 0 ? final.balance / upfront * 100 : null, timeline };
  }

  return { months, replacedLitres, avoidedSpend, appliedGrant, baseline: cashFlow(inputs.installation, 0),
    withSupport: cashFlow(inputs.installation - appliedGrant, inputs.rebate) };
}

const rupeeFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0, minimumFractionDigits: 0,
});
export const money = (amount: number) => rupeeFormatter.format(Math.round(amount) || 0);
export const percent = (value: number) => value.toLocaleString("en-IN", { maximumFractionDigits: 1 }) + "%";
export function paybackLabel(years: number | null) {
  if (years === null) return "Not reached";
  if (years === 0) return "₹0 upfront";
  if (years < .1) return "Under 0.1 years";
  const value = years.toLocaleString("en-IN", { maximumFractionDigits: 1 });
  return value + (value === "1" ? " year" : " years");
}

const exactRupees = new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: 0,
});
export const tariff = (amount: number) => exactRupees.format(amount);
export const resultLabel = (amount: number) => Math.round(amount) === 0 ? "Net at break-even" : amount > 0 ? "Projected net savings" : "Investment still to recover";

export const recoveryAmount = (amount: number) => money(Math.abs(amount));
export const recoverySummary = (amount: number) => resultLabel(amount) + " · " + recoveryAmount(amount);
