"use client";

import { useId, useState, type PointerEvent } from "react";
import { ChartNoAxesCombined, Droplets } from "lucide-react";
import { money, paybackLabel, type CashFlow, type FinanceYear, type estimateFinance } from "@/lib/finance";
import { fmt } from "@/lib/hydrology";

type Estimate = ReturnType<typeof estimateFinance>;
type BalanceKey = "balance" | "presentBalance";
const compact = new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", notation: "compact", maximumFractionDigits: 1,
});

function axis(from: number, to: number) {
  const target = Math.max(1, (to - from) / 4);
  const magnitude = 10 ** Math.floor(Math.log10(target));
  const step = ([1, 2, 2.5, 5, 10].find((factor) => factor * magnitude >= target) ?? 10) * magnitude;
  const low = Math.floor(from / step) * step;
  const high = to === 0 && low === 0 ? step : Math.ceil(to / step) * step;
  const ticks = Array.from({ length: Math.round((high - low) / step) + 1 }, (_, index) => high - index * step);
  return { ticks, position: (amount: number) => (high - amount) / (high - low) * 100 };
}

function trace(timeline: FinanceYear[], key: BalanceKey, x: (year: number) => number, y: (value: number) => number) {
  return timeline.map((point) => x(point.year).toFixed(2) + "," + y(point[key]).toFixed(2)).join(" ");
}

export function ReturnSparkline({ projection }: { projection: CashFlow }) {
  const gradient = useId();
  const values = projection.timeline.map(({ balance }) => balance);
  const scale = axis(Math.min(0, ...values), Math.max(0, ...values));
  const x = (year: number) => 6 + year / (values.length - 1) * 228;
  const y = (balance: number) => 7 + scale.position(balance) * .68;
  const points = trace(projection.timeline, "balance", x, y);
  return <svg className="finance-sparkline" viewBox="0 0 240 82" aria-hidden="true">
    <defs><linearGradient id={gradient} x2="0" y2="1"><stop stopColor="currentColor" stopOpacity=".33" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
    <line x1="6" x2="234" y1={y(0)} y2={y(0)} className="finance-zero-line" />
    <polygon points={points + " 234,80 6,80"} fill={"url(#" + gradient + ")"} />
    <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="234" cy={y(projection.net)} r="4.2" fill="currentColor" />
  </svg>;
}

export function CashFlowChart({ estimate, hasSupport, discountRate }: {
  estimate: Estimate; hasSupport: boolean; discountRate: number;
}) {
  const [display, setDisplay] = useState<BalanceKey>("balance");
  const [selectedYear, setSelectedYear] = useState<number>();
  const gradient = useId();
  const { withSupport, baseline } = estimate;
  const { timeline } = withSupport;
  const years = timeline.length - 1;
  const year = Math.min(years, selectedYear ?? years);
  const values = [...timeline, ...(hasSupport ? baseline.timeline : [])].map((point) => point[display]);
  const scale = axis(Math.min(0, ...values), Math.max(0, ...values));
  const x = (year: number) => year / years * 1_000;
  const y = (balance: number) => scale.position(balance) * 2.4;
  const points = trace(timeline, display, x, y);
  const xTicks = [...new Set([0, Math.round(years / 4), Math.round(years / 2), Math.round(years * 3 / 4), years])];
  const payback = display === "balance" ? withSupport.payback : null;

  function inspect(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse") return;
    const rect = event.currentTarget.getBoundingClientRect();
    setSelectedYear(Math.round(Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)) * years));
  }

  return <section className="glass-panel finance-card" aria-labelledby="finance-flow-heading">
    <div className="finance-card-heading">
      <div><h2 id="finance-flow-heading"><ChartNoAxesCombined size={20} /> Cash flow over time</h2>
        <p>{display === "balance" ? "Running balance after installation and upkeep." : "Cash flow in today’s rupees at a " + discountRate + "% discount rate."}</p></div>
      <div className="finance-switch" role="group" aria-label="Cash flow display">
        <button type="button" aria-pressed={display === "balance"} onClick={() => setDisplay("balance")}>Cash</button>
        <button type="button" aria-pressed={display === "presentBalance"} onClick={() => setDisplay("presentBalance")}>Present value</button>
      </div>
    </div>
    <div className="finance-chart-readout">
      <span>{year === 0 ? "At installation" : "End of year " + year}</span><strong>{money(timeline[year][display])}</strong>
      {hasSupport && <span className="finance-baseline-value">{money(baseline.timeline[year][display])} without benefits</span>}
    </div>
    <div className="finance-plot">
      <div className="finance-y-axis" aria-hidden="true">{scale.ticks.map((tick) => <span key={tick} style={{ top: scale.position(tick) + "%" }}>{compact.format(tick)}</span>)}</div>
      <div className="finance-plot-surface" onPointerMove={inspect}>
        <svg viewBox="0 0 1000 240" preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id={gradient} x2="0" y2="1"><stop stopColor="#75e2b3" stopOpacity=".28" /><stop offset="1" stopColor="#75e2b3" stopOpacity=".02" /></linearGradient></defs>
          {scale.ticks.map((tick) => <line key={tick} x1="0" x2="1000" y1={y(tick)} y2={y(tick)} className={tick === 0 ? "finance-zero-line" : "finance-grid-line"} vectorEffect="non-scaling-stroke" />)}
          <polygon points={points + " 1000,240 0,240"} fill={"url(#" + gradient + ")"} />
          {hasSupport && <polyline points={trace(baseline.timeline, display, x, y)} className="finance-baseline-line" vectorEffect="non-scaling-stroke" />}
          <polyline points={points} className="finance-cash-line" vectorEffect="non-scaling-stroke" />
          <line x1={x(year)} x2={x(year)} y1="0" y2="240" className="finance-guide-line" vectorEffect="non-scaling-stroke" />
        </svg>
        {payback !== null && payback > 0 && <span className="finance-break-dot" aria-hidden="true" style={{ left: payback / years * 100 + "%", top: scale.position(0) + "%" }} />}
        <span className="finance-chart-dot" aria-hidden="true" style={{ left: year / years * 100 + "%", top: scale.position(timeline[year][display]) + "%" }} />
      </div>
      <div className="finance-x-axis" aria-hidden="true">{xTicks.map((tick) => <span key={tick} style={{ left: tick / years * 100 + "%" }}>{tick === 0 ? "Start" : "Y" + tick}</span>)}</div>
    </div>
    <div className="finance-legend">
      <span><i />{hasSupport ? "With confirmed benefits" : "Plan cash flow"}</span>
      {hasSupport && <span><i className="finance-baseline-line" />Without benefits</span>}
      <span><i className="finance-zero-line" />Break-even</span>
      {payback !== null && payback > 0 && <span className="finance-baseline-value">Payback in {paybackLabel(payback)}</span>}
    </div>
    <label className="finance-year-picker"><span>Explore year {year}</span><input aria-label="Explore projection year" aria-valuetext={year === 0 ? "Installation" : "Year " + year} type="range" min={0} max={years} value={year} onChange={(event) => setSelectedYear(event.currentTarget.valueAsNumber)} /></label>
    <details className="finance-disclosure">
      <summary>Year-by-year figures</summary>
      <div className="finance-table-scroll"><table className="finance-table">
        <thead><tr><th scope="col">Year</th><th scope="col">Cash that year</th><th scope="col">Running cash</th><th scope="col">In today’s rupees</th>{hasSupport && <th scope="col">Without benefits</th>}</tr></thead>
        <tbody>{timeline.map((point) => <tr key={point.year}><th scope="row">{point.year === 0 ? "Installation" : point.year}</th><td>{money(point.cash)}</td><td>{money(point.balance)}</td><td>{money(point.presentBalance)}</td>{hasSupport && <td>{money(baseline.timeline[point.year].balance)}</td>}</tr>)}</tbody>
      </table></div>
    </details>
  </section>;
}

export function MonthlySavingsChart({ estimate }: { estimate: Estimate }) {
  const [activeMonth, setActiveMonth] = useState<number>();
  const { months } = estimate;
  const peak = months.reduce((best, month, index) => month.saved > months[best].saved ? index : best, 0);
  const selected = activeMonth ?? peak;
  const active = months[selected];
  const scale = axis(0, Math.max(0, ...months.map(({ saved }) => saved)));
  return <section className="glass-panel finance-card" aria-labelledby="finance-monthly-heading">
    <div className="finance-card-heading">
      <div><h2 id="finance-monthly-heading"><Droplets size={20} /> Monthly water-bill savings</h2><p>Usable rainwater replacing paid supply, before upkeep.</p></div>
      <strong className="finance-year-total">{money(estimate.avoidedSpend)}<small>per modeled year</small></strong>
    </div>
    <div className="finance-chart-readout"><span>{active.month}</span><strong>{money(active.saved)}</strong><span>{fmt(active.replaced)} L replacing paid water</span></div>
    <div className="chart-scroll-area" role="region" aria-label="Monthly water savings chart" tabIndex={0}><div className="finance-month-plot">
      <div className="finance-y-axis" aria-hidden="true">{scale.ticks.map((tick) => <span key={tick} style={{ top: scale.position(tick) + "%" }}>{compact.format(tick)}</span>)}</div>
      <div className="finance-bars">
        <div className="finance-bars-grid" aria-hidden="true">{scale.ticks.map((tick) => <i key={tick} style={{ top: scale.position(tick) + "%" }} />)}</div>
        {months.map(({ month, saved, replaced }, index) => <button type="button" key={month}
          aria-pressed={selected === index} aria-label={month + ": " + money(saved) + " saved, " + fmt(replaced) + " litres of paid water replaced"}
          onPointerEnter={() => setActiveMonth(index)} onFocus={() => setActiveMonth(index)} onClick={() => setActiveMonth(index)}>
          <span className="finance-bar-track"><i style={{ height: (100 - scale.position(saved)) + "%" }} /></span><span className="finance-bar-label">{month}</span>
        </button>)}
      </div>
    </div></div><small className="chart-scroll-hint">Scroll the chart sideways to see every month.</small>
  </section>;
}
