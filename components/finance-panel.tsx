"use client";

import { useState } from "react";
import { Calculator, Droplets, IndianRupee, Landmark, Search, TrendingDown, TrendingUp } from "lucide-react";
import { CashFlowChart, MonthlySavingsChart, ReturnSparkline } from "@/components/finance-charts";
import { TariffTarget } from "./plan-experiments";
import { NumberField } from "@/components/planner-panels";
import { FINANCE_FIELDS, estimateFinance, money, paybackLabel, percent, resultLabel, recoveryAmount, recoverySummary, tariff, usesExampleCosts, type FinanceInputs, type MonthlySupply } from "@/lib/finance";
import { NATIONAL_PROGRAM, localScheme, potentialSchemeBenefit, schemeSearch } from "@/lib/harvesting-schemes";
import { fmt } from "@/lib/hydrology";
import type { marketEstimate } from "@/lib/roof-profile";
import type { PlanningLocation } from "@/lib/weather";
import "./finance-panel.css";

type Estimate = ReturnType<typeof estimateFinance>;
type FinanceProps = {
  costs: FinanceInputs; estimate: Estimate; update: (patch: Partial<FinanceInputs>) => void;
  location: PlanningLocation; roofArea: number; tank: number; supplied: number;
  rainfallLabel: string; supply: MonthlySupply;
  budget: ReturnType<typeof marketEstimate>;
};

export function OverviewFinance({ costs, estimate, onOpen }: {
  costs: FinanceInputs; estimate: Estimate; onOpen: () => void;
}) {
  const projection = estimate.withSupport;
  const Icon = projection.net < 0 ? TrendingDown : TrendingUp;
  return <section className="overview-finance" aria-labelledby="overview-finance-heading">
    <div className="overview-finance-main">
      <h2 id="overview-finance-heading"><Icon size={19} /> Water system · {resultLabel(projection.net)}</h2>
      <div><strong>{recoveryAmount(projection.net)}</strong><span>over {costs.years} years</span></div>
      <small>{costs.installationMode==="estimate" ? "Based on estimated installation costs" : usesExampleCosts(costs) ? "Based on example costs" : "Based on your finance inputs"}</small>
    </div>
    <dl className="overview-finance-metrics">
      <div><dt>{projection.annual < 0 ? "First-year upkeep beyond savings" : "Year-one net savings"}</dt><dd>{recoveryAmount(projection.annual)}</dd></div>
      <div><dt>Payback</dt><dd>{paybackLabel(projection.payback)}</dd></div>
    </dl>
    <div className={"overview-finance-chart" + (projection.net < 0 ? " is-negative" : "")}><ReturnSparkline projection={projection} /></div>
    <button className="finance-open button" type="button" onClick={onOpen}>Explore finance</button>
  </section>;
}

function LocalBenefitPreview({ scheme, costs, supply }: {
  scheme: "delhi" | "pune";
  costs: FinanceInputs;
  supply: MonthlySupply;
}) {
  const [plotArea, setPlotArea] = useState(0);
  const [eligibleAnnualAmount, setEligibleAnnualAmount] = useState(0);
  const [twoProjects,setTwoProjects]=useState(false);
  const delhi = scheme === "delhi";
  const benefit = potentialSchemeBenefit(scheme, plotArea, costs.installation, eligibleAnnualAmount, twoProjects);
  const preview = benefit && estimateFinance(supply, { ...costs, ...benefit, rebateYears: undefined }).withSupport;

  return <details className="finance-scheme-preview">
    <summary>Estimate a potential benefit</summary>
    <div className="finance-fields">
      {!delhi && <label className="finance-cap"><input type="checkbox" checked={twoProjects} onChange={e=>setTwoProjects(e.currentTarget.checked)}/> Both solar and rainwater projects qualify with PMC</label>}
      {delhi && <NumberField label="Plot area" value={plotArea} min={0} max={100_000} step={.1} unit="m²" onChange={setPlotArea} />}
      <NumberField label={delhi ? "Annual bill after harvesting, before rebate" : "Eligible annual municipal tax"} value={eligibleAnnualAmount} min={0} max={10_000_000} unit="₹" onChange={setEligibleAnnualAmount} />
    </div>
    <p className="finance-help">{delhi
      ? "Uses the installation quote as eligible cost. The estimate assumes a functional system and approval from Delhi Jal Board."
      : "Uses 5% for one qualifying project or 10% total for two. Enter only the eligible municipal taxes from your bill."}</p>
    {benefit && preview ? <dl className="finance-preview-values">
      {delhi && <div><dt>Potential grant</dt><dd>{money(benefit.grant)}</dd></div>}
      <div><dt>Potential annual rebate</dt><dd>{money(benefit.rebate)}</dd></div>
      <div><dt>Payback if approved</dt><dd>{paybackLabel(preview.payback)}</dd></div>
      <div><dt>Outlook after {costs.years} years if approved</dt><dd>{recoverySummary(preview.net)}</dd></div>
    </dl> : <p className="finance-help">The published thresholds start at a 100 m² plot. Enter plot area from your property records.</p>}
  </details>;
}

function FinanceSchemes({ location, costs, supply }: Pick<FinanceProps, "location" | "costs" | "supply">) {
  const scheme = localScheme(location);
  return <section className="glass-panel finance-card" aria-labelledby="finance-schemes">
    <div className="finance-section-heading">
      <div className="workspace-section-heading"><Landmark size={22} /><h2 id="finance-schemes">Government schemes</h2></div>
      <a className="button secondary finance-search" href={schemeSearch(location)} target="_blank" rel="noopener noreferrer"><Search size={17} />Search Google for local schemes</a>
    </div>
    <div className="finance-scheme-grid">
      <div className="finance-scheme">
        <p className="finance-authority">{scheme?.authority ?? location.name}</p>
        <h3>{scheme?.title ?? "Local incentives"}</h3>
        <p>{scheme?.description ?? "HydroLens has no verified local scheme on file for this location. Search for recent notices from your municipality or water board."}</p>
        {scheme && <>
          <p>{scheme.nextStep}</p>
          <div className="finance-sources">{scheme.sources.map(({ label, url }) => <a key={url} href={url} target="_blank" rel="noopener noreferrer">{label}</a>)}</div>
          {(scheme.id === "delhi" || scheme.id === "pune") && <LocalBenefitPreview key={scheme.id} scheme={scheme.id} costs={costs} supply={supply} />}
        </>}
      </div>
      <div className="finance-scheme">
        <p className="finance-authority">{NATIONAL_PROGRAM.authority}</p>
        <h3>{NATIONAL_PROGRAM.title}</h3>
        <p>{NATIONAL_PROGRAM.description}</p>
        <div className="finance-sources"><a href={NATIONAL_PROGRAM.source.url} target="_blank" rel="noopener noreferrer">{NATIONAL_PROGRAM.source.label}</a></div>
      </div>
    </div>
  </section>;
}

function FinanceBreakdown({ estimate, costs }: { estimate: Estimate; costs: FinanceInputs }) {
  const { withSupport, avoidedSpend, appliedGrant, replacedLitres } = estimate;
  const receivedRebates = withSupport.timeline.reduce((sum, point) => sum + point.rebate, 0);
  const annualVolume = (replacedLitres / 1000).toLocaleString("en-IN", { maximumFractionDigits: 3 });

  return <section className="glass-panel finance-card finance-breakdown" aria-labelledby="finance-math-heading">
    <div className="finance-card-heading"><div><h2 id="finance-math-heading"><Calculator size={20} /> How we got this</h2><p>{costs.years}-year undiscounted cash totals</p></div></div>
    <dl className="finance-ledger">
      <div><dt>Water purchases avoided<small>{annualVolume} kL/yr × {tariff(costs.waterRate)} × {costs.years} years</small></dt><dd>{money(avoidedSpend * costs.years)}</dd></div>
      {costs.rebate > 0 && <div><dt>Confirmed rebates<small>{money(costs.rebate)}/yr for {Math.min(costs.rebateYears ?? costs.years, costs.years)} years</small></dt><dd>{money(receivedRebates)}</dd></div>}
      <div><dt>Upkeep<small>{money(costs.maintenance)}/yr × {costs.years} years</small></dt><dd>{money(-costs.maintenance * costs.years)}</dd></div>
      <div><dt>Upfront paid<small>{money(costs.installation)} quote{appliedGrant > 0 ? " − " + money(appliedGrant) + " grant" : ""}</small></dt><dd>{money(-withSupport.upfront)}</dd></div>
    </dl>
    <div className="finance-ledger-total"><span>{resultLabel(withSupport.net)}</span><strong>{recoveryAmount(withSupport.net)}</strong></div>
    <p className="finance-help">{withSupport.roi === null ? "A percentage return needs an upfront cost above ₹0." : "Simple ROI = " + money(withSupport.net) + " ÷ " + money(withSupport.upfront) + " × 100 = " + percent(withSupport.roi) + "."}</p>
    <details className="finance-disclosure">
      <summary>Model assumptions</summary>
      <p className="finance-help">The model repeats the monthly water supply and prices each year. Payback marks when the cash balance recovers and stays non-negative through the projection. The estimate interpolates within that year.</p>
      <p className="finance-help">Present value discounts each year’s net cash. The estimate uses constant prices and excludes financing and major replacements.</p>
    </details>
  </section>;
}

export function FinancePanel({ costs, estimate, update, location, roofArea, tank, supplied, rainfallLabel, supply, budget }: FinanceProps) {
  const { withSupport, replacedLitres } = estimate;
  const hasSupport = estimate.appliedGrant > 0 || costs.rebate > 0;
  const budgetItems = [
    {label: "Tank", cost: budget.storage}, {label: "Gutters", cost: budget.gutters},
    {label: "Filter", cost: budget.filter}, {label: "Installation", cost: budget.installation},
  ];

  function field(key: keyof typeof FINANCE_FIELDS, fallback = 0) {
    return <NumberField key={key} {...FINANCE_FIELDS[key]} value={costs[key] ?? fallback} onChange={(value) => update({ [key]: value, ...(key === "installation" ? {installationMode:"quote" as const} : {}) })} />;
  }

  return <div className="finance-workspace">
    <section className="finance-outlook" aria-labelledby="finance-outlook-heading">
      <div className="finance-outlook-total">
        <h2 id="finance-outlook-heading"><IndianRupee size={18} /> Water system · {resultLabel(withSupport.net)}</h2>
        <strong>{recoveryAmount(withSupport.net)}</strong>
        <p>Water system installation and upkeep over {costs.years} years. Solar costs and electricity savings are excluded.</p>
        <div className="finance-hero-actions">
          <span className="finance-assumption-label">{costs.installationMode==="estimate" ? "Using a market budget estimate" : usesExampleCosts(costs) ? "Using example costs" : "Using your cost inputs"}</span>
          <button className="workspace-inline-action" type="button" onClick={() => {
            const heading = document.getElementById("finance-inputs");
            heading?.focus({ preventScroll: true });
            heading?.scrollIntoView({ block: "start" });
          }}>Edit assumptions</button>
        </div>
      </div>
      <dl className="finance-outlook-kpis">
        <div><dt>{withSupport.annual < 0 ? "First-year upkeep beyond savings" : "Year-one net savings"}</dt><dd>{recoveryAmount(withSupport.annual)}</dd><small>{costs.rebate > 0 ? "After upkeep and rebate" : "After annual upkeep"}</small></div>
        <div><dt>Simple payback</dt><dd>{paybackLabel(withSupport.payback)}</dd><small>{withSupport.payback === null ? "Within " + costs.years + " years" : "Time to recover upfront cost"}</small></div>
        <div><dt>Simple ROI</dt><dd>{withSupport.roi === null ? "—" : percent(withSupport.roi)}</dd><small>Over {costs.years} years</small></div>
        <div><dt>Net present value</dt><dd>{money(withSupport.npv)}</dd><small>At {costs.discountRate ?? 0}% annual discount</small></div>
      </dl>
    </section>
    <details className="glass-panel budget-detail">
      <summary><span>Estimated installation budget</span><b>{money(budget.low)} – {money(budget.high)}</b></summary>
      <div className="budget-body">
        <p>The planning estimate is {money(budget.total)}, rounded to the nearest ₹500. Your tank, roof and gutter choices set the budget. Delivery and local labour can change a quote.</p>
        <div className="budget-strip" aria-hidden="true">{budgetItems.map(item => <i key={item.label} style={{flexGrow: item.cost}}/>)}</div>
        <dl>{budgetItems.map(item => <div key={item.label}><dt>{item.label}</dt><dd>{money(item.cost)}</dd></div>)}</dl>
        <div className="budget-actions">{costs.installationMode === "quote"
          ? <button className="button secondary" onClick={() => update({installationMode: "estimate"})}>Use the estimated cost</button>
          : <span>Using the estimated cost</span>}
          <a href="https://www.sintexonline.com/water-tanks/?filter_cat=water-storage-tanks" target="_blank" rel="noreferrer">Tank price reference</a>
        </div>
      </div>
    </details>
    <section className="glass-panel finance-water" aria-label="Rainwater used in the calculation">
      <span className="finance-water-icon"><Droplets size={23} /></span>
      <div><strong>{fmt(supplied)} L/year of usable rainwater</strong><p>{fmt(roofArea)} m² connected catchment · {fmt(tank)} L tank · {rainfallLabel}</p></div>
      <p><strong>{fmt(replacedLitres)} L/year</strong> replaces water you would have paid for.</p>
    </section>
    <div className="finance-layout">
      <CashFlowChart estimate={estimate} hasSupport={hasSupport} discountRate={costs.discountRate ?? 0} />
      <FinanceBreakdown estimate={estimate} costs={costs} />
    </div>
    <div className="finance-layout">
      <MonthlySavingsChart estimate={estimate} />
      <section className="glass-panel finance-card" aria-labelledby="finance-inputs">
        <div className="finance-card-heading"><div><h2 id="finance-inputs" tabIndex={-1}><Calculator size={20} /> Costs and usage</h2><p>Installation starts with a market-based budget. Editing the quote switches to your own amount. Use what you pay for the last 1,000 L of water on your bill. Use ₹0 for flat or free water.</p></div></div>
        <div className="finance-fields">{field("installation")}{field("maintenance")}{field("waterRate")}{field("paidShare")}{field("years")}{field("discountRate")}</div>
        <label className="finance-cap"><input type="checkbox" checked={costs.monthlyPaidLimit !== undefined} onChange={(event) => update({ monthlyPaidLimit: event.currentTarget.checked ? 0 : undefined })} /> Limit paid water using my bill</label>
        {costs.monthlyPaidLimit !== undefined && <div className="finance-fields">{field("monthlyPaidLimit")}</div>}
        <details className="finance-disclosure" open={hasSupport || undefined}>
          <summary>Confirmed grants and rebates</summary>
          <div className="finance-fields">{field("grant")}{field("rebate")}{costs.rebate > 0 && field("rebateYears", costs.years)}</div>
          <p className="finance-help">Use confirmed benefits for {location.name}. Annual rebates count for the entered term.</p>
          {costs.grant > costs.installation && <p className="finance-help">The estimate applies up to {money(costs.installation)} of the entered grant.</p>}
        </details>
      </section>
    </div>
    <TariffTarget costs={costs} replacedLitres={replacedLitres} />
    <FinanceSchemes location={location} costs={costs} supply={supply} />
  </div>;
}
