export const FINANCE_FIELDS = {
  installation: { label: "Installation quote", unit: "₹", min: 0, max: 100_000_000, step: 1 },
  maintenance: { label: "Annual upkeep", unit: "₹/year", min: 0, max: 1_000_000, step: 1 },
  waterRate: { label: "Avoidable water cost", unit: "₹/kL", min: 0, max: 10_000, step: .01 },
  paidShare: { label: "Share replacing paid water", unit: "%", min: 0, max: 100, step: 1 },
  years: { label: "Years to compare", unit: "years", min: 1, max: 30, step: 1 },
  grant: { label: "Confirmed one-time grant", unit: "₹", min: 0, max: 100_000_000, step: 1 },
  rebate: { label: "Confirmed annual rebate", unit: "₹/year", min: 0, max: 1_000_000, step: 1 },
} as const;

type FinanceField = keyof typeof FINANCE_FIELDS;
export type FinanceInputs = Record<FinanceField, number>;
const keys = Object.keys(FINANCE_FIELDS) as FinanceField[];

export const DEFAULT_FINANCE: FinanceInputs = {
  installation: 45_000,
  maintenance: 1_500,
  waterRate: 100,
  paidShare: 100,
  years: 15,
  grant: 0,
  rebate: 0,
};

export function parseFinance(raw: unknown): FinanceInputs {
  if (!raw || typeof raw !== "object") throw new Error("The finance assumptions are invalid.");
  const values = raw as Record<string, unknown>;
  const finance = { ...DEFAULT_FINANCE };
  for (const key of keys) {
    const value = values[key];
    const { min, max, step, label } = FINANCE_FIELDS[key];
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max || (step === 1 && !Number.isInteger(value))) {
      throw new Error("Invalid finance assumption: " + label + ".");
    }
    finance[key] = value;
  }
  return finance;
}

export type CashFlow = {
  upfront: number;
  annual: number;
  net: number;
  payback: number | null;
  roi: number | null;
};

export function estimateFinance(suppliedLitres: number, inputs: FinanceInputs) {
  const replacedLitres = suppliedLitres * inputs.paidShare / 100;
  const avoidedSpend = replacedLitres / 1_000 * inputs.waterRate;
  const appliedGrant = Math.min(inputs.installation, inputs.grant);

  function cashFlow(upfront: number, rebate: number): CashFlow {
    const annual = avoidedSpend + rebate - inputs.maintenance;
    const net = annual * inputs.years - upfront;
    return {
      upfront,
      annual,
      net,
      payback: upfront === 0 ? 0 : annual > 0 ? upfront / annual : null,
      roi: upfront > 0 ? net / upfront * 100 : null,
    };
  }

  return {
    replacedLitres, avoidedSpend, appliedGrant,
    baseline: cashFlow(inputs.installation, 0),
    withSupport: cashFlow(inputs.installation - appliedGrant, inputs.rebate),
  };
}

const rupeeFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0, minimumFractionDigits: 0,
});
export const money = (amount: number) => rupeeFormatter.format(Math.round(amount) || 0);
export const percent = (value: number) => value.toLocaleString("en-IN", { maximumFractionDigits: 1 }) + "%";
export function paybackLabel(years: number | null) {
  if (years === null) return "No payback";
  if (years === 0) return "₹0 upfront";
  if (years < .1) return "Under 0.1 years";
  const value = years.toLocaleString("en-IN", { maximumFractionDigits: 1 });
  return value + (value === "1" ? " year" : " years");
}
