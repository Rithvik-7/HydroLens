"use client";

import { useState } from "react";
import { fmt, simulate, type PlanningInputs } from "@/lib/hydrology";
import { type RoofProfile } from "@/lib/roof-profile";
import { DrySpellTest } from "./plan-experiments";

type TankProps = {
  inputs: PlanningInputs; update: (patch: Partial<PlanningInputs>) => void;
  roof: RoofProfile; onRoof: (patch: Partial<RoofProfile>) => void;
};

export function TankStudio({inputs, update, roof, onRoof}: TankProps) {
  const [month, setMonth] = useState(7);
  const result = simulate(inputs);
  const current = result.monthly[month];
  const stored = current.closingStorage;
  const level = inputs.tank ? stored / inputs.tank * 100 : 0;
  const daily = inputs.people * inputs.dailyPerPerson;
  const rangeMin = Math.min(1000, inputs.tank);
  const rangeMax = Math.max(15000, inputs.tank);

  return <section className="glass-panel tank-studio">
    <div className="tank-studio-copy">
      <span className="workspace-kicker">Make room for rain</span><h2>Inside your tank</h2>
      <p>{daily > 0 ? "Filled to the top, this tank holds " + (inputs.tank / daily).toFixed(1) + " days of your planned water use." : "Set a daily water use below to estimate how long this tank would last."}</p>
      <label>Tank capacity <strong>{fmt(inputs.tank)} L</strong><input aria-label="Tank capacity studio" type="range" min={rangeMin} max={rangeMax} step={inputs.tank % 500 === 0 ? 500 : "any"} value={inputs.tank} onChange={e => update({tank: Math.round(e.currentTarget.valueAsNumber)})}/></label>
      <div className="tank-presets">{[2000,5000,10000,15000].map(tank => <button key={tank} aria-pressed={inputs.tank === tank} onClick={() => update({tank})}>{fmt(tank)} L</button>)}</div>
      <label>See water left at month end<select aria-label="Tank preview month" value={month} onChange={e => setMonth(Number(e.target.value))}>{result.monthly.map((m,i) => <option key={m.month} value={i}>{m.month}</option>)}</select></label>
      <label>Storage construction<select value={roof.tankType} onChange={e => onRoof({tankType:e.target.value})}><option>Above-ground plastic</option><option>Underground sump</option></select></label>
      <p className="field-help">{roof.tankType === "Underground sump" ? "A buried sump saves surface space and adds civil works, waterproofing and access requirements." : "The estimate uses a covered, opaque polyethylene tank with a screened inlet and access for cleaning."}</p>
    </div>
    <div className="tank-display">
      <div className="big-tank" style={{width: (140 + Math.cbrt(Math.min(inputs.tank,15000)/15000)*95) + "px"}} role="img" aria-label={current.month + " modeled closing storage " + fmt(stored) + " litres"}>
        <div className="big-tank-lid"/><div className="big-tank-water" hidden={stored === 0} style={{height: level + "%"}}/><div className="big-tank-ribs"><i/><i/><i/><i/></div><strong>{fmt(stored)}<small>litres stored</small></strong>
      </div>
      <span>{current.month} · {level.toFixed(0)}% full at month end</span>
    </div>
    <DrySpellTest stored={stored} month={current.month} daily={daily} />
  </section>;
}
