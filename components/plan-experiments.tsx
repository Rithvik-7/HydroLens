"use client";

import { useState, type ReactNode } from "react";
import { CalendarDays, CloudRain, Gauge, Sun } from "lucide-react";
import { fmt, simulate, type MonthResult, type PlanningInputs } from "@/lib/hydrology";
import { tariff, type FinanceInputs } from "@/lib/finance";
import { breakEvenTariff, drySpell, stormBalance } from "@/lib/plan-experiments";
import "./plan-experiments.css";

function ExperimentsHeading({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return <header className="experiment-heading"><span className="experiment-icon">{icon}</span><div><h2>{title}</h2><p>{children}</p></div></header>;
}

export function WaterYear({ months }: { months: MonthResult[] }) {
  const [chosen, setChosen] = useState<number | null>(null);
  const wettest = months.reduce((best, m, index) => m.rain > months[best].rain ? index : best, 0);
  const active = chosen ?? wettest;
  const month = months[active];
  const highest = Math.max(1, ...months.map(m => m.rain));
  const need = month.supplied + month.unmet;
  const coverage = need ? 100 * month.supplied / need : 0;
  return <section className="glass-panel plan-experiment water-year">
    <ExperimentsHeading title="Your water year" icon={<CalendarDays size={21}/>}>Choose a month to see where your water comes from.</ExperimentsHeading>
    <div className="season-strip" role="group" aria-label="Select a month">{months.map((m, i) =>
      <button key={m.month} type="button" onClick={() => setChosen(i)} aria-pressed={active === i} aria-label={m.month + ", " + fmt(m.rain) + " millimetres of rain"}>
        <span className="season-bar"><i style={{height: m.rain / highest * 100 + "%"}} /></span><span>{m.month}</span>
      </button>)}</div>
    <div className="season-reading">
      <div><strong>{month.month}</strong><span>{fmt(month.rain)} mm of rain</span></div>
      <div><strong>{fmt(month.supplied)} L</strong><span>supplied by your tank</span></div>
      <div><strong>{fmt(month.unmet)} L</strong><span>needed from elsewhere</span></div>
    </div>
    <div className="experiment-track" role="img" aria-label={coverage.toFixed(1) + "% of monthly demand met by rainwater"}><i style={{width: coverage + "%"}} /></div>
    <p className="experiment-note">{need ? coverage.toFixed(0) + "% of " + month.month + " demand covered by stored rainwater." : "This plan has no water demand this month."}</p>
  </section>;
}

export function StormTest({ inputs }: { inputs: PlanningInputs }) {
  const [depth, setDepth] = useState(15);
  const [start, setStart] = useState(50);
  const storm = stormBalance(inputs, depth, start);
  return <section className="glass-panel plan-experiment">
    <ExperimentsHeading icon={<CloudRain size={21}/>} title="Run a storm over your roof">Use your connected area to see what fits in the tank during one shower.</ExperimentsHeading>
    <div className="experiment-split">
      <div className="experiment-controls">
        <label className="experiment-range"><span>Rain in one shower <b>{depth} mm</b></span><input type="range" min={0} max={100} value={depth} onChange={e => setDepth(e.currentTarget.valueAsNumber)}/></label>
        <div className="experiment-presets" role="group" aria-label="Starting tank level">{[0,50,100].map((p,i) => <button type="button" key={p} aria-pressed={start === p} onClick={() => setStart(p)}>{["Starts empty","Half full","Starts full"][i]}</button>)}</div>
      </div>
      <div className="experiment-readout"><strong>{fmt(storm.captured)} <small>L added</small></strong>
        <div className="experiment-track storm-track" aria-hidden="true"><i style={{width: (inputs.tank ? 100 * storm.start / inputs.tank : 0) + "%"}}/><i style={{width: (inputs.tank ? 100 * storm.captured / inputs.tank : 0) + "%"}}/></div>
        <p>{fmt(storm.runoff)} L reaches the tank · {fmt(storm.overflow)} L overflows</p>
      </div>
    </div><p className="experiment-note">Assumes no water is drawn during the shower. Your saved rainfall stays the same.</p>
  </section>;
}

export function RainRehearsal({ inputs }: { inputs: PlanningInputs }) {
  const [cut, setCut] = useState(30);
  const baseline = simulate(inputs);
  const trial = simulate({...inputs, rain: inputs.rain.map(mm => mm * (1 - cut / 100))});
  return <section className="glass-panel plan-experiment">
    <ExperimentsHeading icon={<Sun size={21}/>} title="Rehearse a drier year">Reduce each month’s rain and compare how much household demand the tank can cover.</ExperimentsHeading>
    <div className="experiment-split">
      <label className="experiment-range"><span>Less rain than your plan <b>{cut}%</b></span><input type="range" min={0} max={100} step={5} value={cut} onChange={e => setCut(e.currentTarget.valueAsNumber)} /></label>
      <div className="comparison-bars">
        {[{value: baseline.coverage, label: "Your plan"}, {value: trial.coverage, label: "Drier year"}].map(({value, label}) => <div key={label}><span>{label}</span><i className="experiment-track"><i style={{width: value + "%"}}/></i><b>{value.toFixed(0)}%</b></div>)}
      </div>
    </div><p className="experiment-note">With {fmt(trial.annualRain)} mm in this scenario, the tank supplies <strong>{fmt(trial.supplied)} L</strong> over the year. This is a what-if estimate.</p>
  </section>;
}

export function DrySpellTest({ stored, month, daily }: { stored: number; month: string; daily: number }) {
  const [days, setDays] = useState(7);
  const result = drySpell(stored, daily, days);
  return <div className="dry-spell">
    <div className="experiment-subhead"><Sun size={18}/><h3>Try a rain-free spell</h3></div>
    <label className="experiment-range"><span>Dry days after {month} <b>{days}</b></span><input type="range" min={1} max={30} value={days} onChange={e => setDays(e.currentTarget.valueAsNumber)}/></label>
    <p>Starting with {fmt(stored)} L, your tank supplies <strong>{fmt(result.used)} L</strong>. {result.shortfall > 0 ? "You would need " + fmt(result.shortfall) + " L from another source." : fmt(result.remaining) + " L would remain."}</p>
  </div>;
}

export function TariffTarget({ costs, replacedLitres }: { costs: FinanceInputs; replacedLitres: number }) {
  const [selected, setSelected] = useState<number | null>(null);
  const terms = Array.from(new Set([5, 10, costs.years])).sort((a,b) => a-b);
  const years = selected !== null && terms.includes(selected) ? selected : costs.years;
  const rate = breakEvenTariff(costs, replacedLitres, years);
  return <section className="glass-panel plan-experiment tariff-target">
    <ExperimentsHeading icon={<Gauge size={21}/>} title="What water price makes it pay?">Find the price per 1,000 litres that would recover your costs by a target year.</ExperimentsHeading>
    <div className="experiment-split"><div className="experiment-presets" role="group" aria-label="Target payback term">{terms.map(term =>
      <button type="button" key={term} aria-pressed={term === years} onClick={() => setSelected(term)}>{term} years</button>)}</div>
      <div className="experiment-readout">{rate === null ? <strong className="tariff-unavailable">No paid water replaced</strong> : <strong>{tariff(rate)} <small>/ kL</small></strong>}
        <p>{rate === null ? "Check paid usage in your finance assumptions." : "Your current water price is " + tariff(costs.waterRate) + " / kL."}</p></div>
    </div><p className="experiment-note">Uses your installation cost, upkeep and confirmed benefits. Assumes the same annual usage and compares undiscounted cash.</p>
  </section>;
}
