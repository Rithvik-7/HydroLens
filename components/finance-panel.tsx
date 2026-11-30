"use client";

import { useState } from "react";
import { ChartNoAxesCombined, IndianRupee, Droplets, Landmark, Search } from "lucide-react";
import { NumberField } from "@/components/planner-panels";
import { FINANCE_FIELDS, estimateFinance, money, paybackLabel, percent, type CashFlow, type FinanceInputs } from "@/lib/finance";
import { NATIONAL_PROGRAM, localScheme, potentialSchemeBenefit, schemeSearch } from "@/lib/harvesting-schemes";
import { fmt } from "@/lib/hydrology";
import type { PlanningLocation } from "@/lib/weather";
import "./finance-panel.css";

const costFields = ["installation", "maintenance", "waterRate", "paidShare", "years"] as const;
type Comparison = ReturnType<typeof estimateFinance>;
type FinanceProps = {
  costs: FinanceInputs;
  update: (patch: Partial<FinanceInputs>) => void;
  location: PlanningLocation;
  roofArea: number;
  tank: number;
  supplied: number;
  rainfallLabel: string;
};

function FlowChart({ baseline, withSupport, years, hasSupport }: {
  baseline: CashFlow;
  withSupport: CashFlow;
  years: number;
  hasSupport: boolean;
}) {
  const low = Math.min(baseline.net, withSupport.net, -baseline.upfront);
  const high = Math.max(0, baseline.net, withSupport.net);
  const y = (amount: number) => 14 + (high - amount) / (high - low || 1) * 110;
  const milestones = [
    { year: 0, label: "Installation" },
    ...[...new Set([1, Math.ceil(years / 2), years])].map((year) => ({ year, label: "Year " + year })),
  ];

  return <>
    <svg className="finance-flow-chart" viewBox="0 0 520 138" preserveAspectRatio="none" aria-hidden="true">
      <line x1="9" x2="511" y1={y(0)} y2={y(0)} className="finance-break-even" vectorEffect="non-scaling-stroke" />
      <path d={"M 9 " + y(-baseline.upfront) + " L 511 " + y(baseline.net)} className={hasSupport ? "finance-flow-base" : "finance-flow-active"} vectorEffect="non-scaling-stroke" />
      {hasSupport && <path d={"M 9 " + y(-withSupport.upfront) + " L 511 " + y(withSupport.net)} className="finance-flow-active" vectorEffect="non-scaling-stroke" />}
    </svg>
    <div className="finance-flow-key"><span>Installation</span><span>Year {years}</span></div>
    <div className="finance-legend"><span><i className="finance-dashed" /> Break-even</span>
      {hasSupport && <span><i className="finance-base" /> Without support</span>}
      <span><i />{hasSupport ? " With confirmed support" : " Without support"}</span>
    </div>
    <table className="finance-table">
      <thead><tr><th scope="col">Milestone</th><th scope="col">Without support</th>{hasSupport && <th scope="col">With support</th>}</tr></thead>
      <tbody>{milestones.map(({ year, label }) => <tr key={year}>
        <th scope="row">{label}</th>
        <td>{money(baseline.annual * year - baseline.upfront)}</td>
        {hasSupport && <td>{money(withSupport.annual * year - withSupport.upfront)}</td>}
      </tr>)}</tbody>
    </table>
  </>;
}

function LocalBenefitPreview({ scheme, costs, supplied }: {
  scheme: "delhi" | "pune";
  costs: FinanceInputs;
  supplied: number;
}) {
  const [plotArea, setPlotArea] = useState(0);
  const [eligibleAnnualAmount, setEligibleAnnualAmount] = useState(0);
  const delhi = scheme === "delhi";
  const benefit = potentialSchemeBenefit(scheme, plotArea, costs.installation, eligibleAnnualAmount);
  const preview = benefit && estimateFinance(supplied, { ...costs, ...benefit }).withSupport;

  return <details className="finance-scheme-preview">
    <summary>Estimate a potential benefit</summary>
    <div className="finance-fields">
      {delhi && <NumberField label="Plot area" value={plotArea} min={0} max={100_000} step={.1} unit="m²" onChange={setPlotArea} />}
      <NumberField label={delhi ? "Annual bill after harvesting, before rebate" : "Eligible annual municipal tax"} value={eligibleAnnualAmount} min={0} max={10_000_000} unit="₹" onChange={setEligibleAnnualAmount} />
    </div>
    <p className="finance-help">{delhi
      ? "Uses the installation quote as eligible cost. The estimate assumes a functional system and approval from Delhi Jal Board."
      : "Uses Pune’s 5% rate for one project. Enter only the eligible tax lines from your bill."}</p>
    {benefit && preview ? <dl className="finance-preview-values">
      {delhi && <div><dt>Potential grant</dt><dd>{money(benefit.grant)}</dd></div>}
      <div><dt>Potential annual rebate</dt><dd>{money(benefit.rebate)}</dd></div>
      <div><dt>Payback if approved</dt><dd>{paybackLabel(preview.payback)}</dd></div>
      <div><dt>Net after {costs.years} years if approved</dt><dd>{money(preview.net)}</dd></div>
    </dl> : <p className="finance-help">The published thresholds start at a 100 m² plot. Enter plot area from your property records.</p>}
  </details>;
}

function FinanceSchemes({ location, costs, supplied }: Pick<FinanceProps, "location" | "costs" | "supplied">) {
  const scheme = localScheme(location);
  return <section className="glass-panel finance-section" aria-labelledby="finance-schemes">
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
          {(scheme.id === "delhi" || scheme.id === "pune") && <LocalBenefitPreview key={scheme.id} scheme={scheme.id} costs={costs} supplied={supplied} />}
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

function AnnualBreakdown({ comparison, costs }: { comparison: Comparison; costs: FinanceInputs }) {
  const { withSupport, baseline, avoidedSpend, appliedGrant } = comparison;
  const hasSupport = appliedGrant > 0 || costs.rebate > 0;
  return <section className="glass-panel finance-section" aria-labelledby="finance-flow">
    <div className="workspace-section-heading"><ChartNoAxesCombined size={22} /><h2 id="finance-flow">Cash flow over time</h2></div>
    <dl className="finance-annual">
      <div><dt>Water purchases avoided per year</dt><dd>{money(avoidedSpend)}</dd></div>
      <div><dt>Annual upkeep</dt><dd>{money(-costs.maintenance)}</dd></div>
      {costs.rebate > 0 && <div><dt>Confirmed annual rebate</dt><dd>{money(costs.rebate)}</dd></div>}
      {appliedGrant > 0 && <div><dt>One-time grant applied</dt><dd>{money(appliedGrant)}</dd></div>}
      <div><dt>Upfront cost after grants</dt><dd>{money(withSupport.upfront)}</dd></div>
    </dl>
    <FlowChart baseline={baseline} withSupport={withSupport} years={costs.years} hasSupport={hasSupport} />
    <p className="finance-help">This comparison repeats the same rainfall, usage, rates, and upkeep each year. It excludes financing, replacements, inflation, and the time value of money.</p>
  </section>;
}

export function FinancePanel({ costs, update, location, roofArea, tank, supplied, rainfallLabel }: FinanceProps) {
  const comparison = estimateFinance(supplied, costs);
  const { withSupport, replacedLitres } = comparison;
  const hasSupport = comparison.appliedGrant > 0 || costs.rebate > 0;
  const timing = withSupport.payback !== null && withSupport.payback > costs.years;

  function field(key: keyof FinanceInputs) {
    return <NumberField key={key} {...FINANCE_FIELDS[key]} value={costs[key]} onChange={(amount) => update({ [key]: amount })} />;
  }

  return <div className="finance-workspace">
    <section className="workspace-summary finance-stats" aria-label="Finance estimates">
      <article className="workspace-primary-stat">
        <div><IndianRupee size={19} /><span>Annual net savings</span></div>
        <strong className={withSupport.annual < 0 ? "finance-negative" : undefined}>{money(withSupport.annual)}</strong>
        <p>{hasSupport ? "After upkeep, including confirmed rebate amounts" : "After upkeep, before any financial support"}</p>
      </article>
      <article className="workspace-stat">
        <div><span>Simple payback</span></div>
        <strong className="finance-payback">{paybackLabel(withSupport.payback)}</strong>
        <p>{withSupport.payback === null ? "Annual savings do not cover upkeep" : timing ? "Beyond your comparison period" : "Time to recover your upfront cost"}</p>
      </article>
      <article className="workspace-stat">
        <div><span>Net return in {costs.years} years</span></div>
        <strong className={withSupport.net < 0 ? "finance-negative" : undefined}>{money(withSupport.net)}</strong>
        <p>{withSupport.roi === null ? "Percent ROI unavailable at ₹0 upfront" : percent(withSupport.roi) + " simple ROI"}</p>
      </article>
    </section>

    <section className="glass-panel finance-water" aria-label="Rainwater used in the calculation">
      <span className="finance-water-icon"><Droplets size={23} /></span>
      <div><strong>{fmt(supplied)} L/year of usable rainwater</strong>
        <p>{fmt(roofArea)} m² roof · {fmt(tank)} L tank · {rainfallLabel}</p></div>
      <p><strong>{fmt(replacedLitres)} L/year</strong> replaces water you would pay for. Rebates affect cost. Your roof and tank determine the water yield.</p>
    </section>

    <div className="finance-layout">
      <section className="glass-panel finance-section" aria-labelledby="finance-inputs">
        <div className="workspace-section-heading"><IndianRupee size={22} /><h2 id="finance-inputs">Costs and usage</h2></div>
        <p className="finance-help">Starting values are examples. Use your installer quote and the price you avoid for each 1,000 L. For a flat or free bill, enter ₹0 unless you reduce another paid supply.</p>
        <div className="finance-fields">{costFields.map(field)}</div>
        <details className="finance-support" open={costs.grant > 0 || costs.rebate > 0 || undefined}>
          <summary>Confirmed grants and rebates</summary>
          <div className="finance-fields">{field("grant")}{field("rebate")}</div>
          <p className="finance-help">Enter confirmed amounts for {location.name}. Use the extra annual rebate attributable to rainwater harvesting.</p>
          {costs.grant > costs.installation && <p className="finance-help">The grant applied is capped at the installation cost.</p>}
        </details>
      </section>
      <AnnualBreakdown comparison={comparison} costs={costs} />
    </div>
    <FinanceSchemes location={location} costs={costs} supplied={supplied} />
  </div>;
}
