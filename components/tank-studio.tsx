"use client";
import {useState} from "react";
import {fmt,simulate,type PlanningInputs} from "@/lib/hydrology";
import {DEFAULT_ROOF,type RoofProfile} from "@/lib/roof-profile";
export function TankStudio({inputs,update,roof=DEFAULT_ROOF,onRoof}:{inputs:PlanningInputs;update:(p:Partial<PlanningInputs>)=>void;roof?:RoofProfile;onRoof?:(p:Partial<RoofProfile>)=>void}){
 const [month,setMonth]=useState(7);const result=simulate(inputs);const storage=result.monthly[month].closingStorage;
 const level=inputs.tank?storage/inputs.tank*100:0,days=inputs.tank/(inputs.people*inputs.dailyPerPerson||1);
 return <section className="glass-panel tank-studio"><div className="tank-studio-copy"><span className="workspace-kicker">Make room for rain</span><h2>A tank you can understand.</h2><p>A {fmt(inputs.tank)} litre tank holds about {days.toFixed(1)} days of your entered household demand when full.</p>
 <label>Tank capacity <strong>{fmt(inputs.tank)} L</strong><input aria-label="Tank capacity studio" type="range" min={1000} max={15000} step={500} value={inputs.tank} onChange={e=>update({tank:e.target.valueAsNumber})}/></label>
 <div className="tank-presets">{[2000,5000,10000,15000].map(tank=><button key={tank} aria-pressed={inputs.tank===tank} onClick={()=>update({tank})}>{fmt(tank)} L</button>)}</div>
 <label>See stored water at month end<select aria-label="Tank preview month" value={month} onChange={e=>setMonth(Number(e.target.value))}>{result.monthly.map((m,i)=><option key={m.month} value={i}>{m.month}</option>)}</select></label>
 <label>Storage construction<select value={roof.tankType} onChange={e=>onRoof?.({tankType:e.target.value})}><option>Above-ground plastic</option><option>Underground sump</option></select></label>
 <p className="field-help">{roof.tankType==="Underground sump"?"A buried sump saves surface space and adds civil works, waterproofing and access requirements.":"A covered, opaque polyethylene tank is the default cost assumption. Use a screened inlet, first-flush diverter and accessible cleaning lid."}</p></div>
 <div className="tank-display"><div className="big-tank" style={{width:(140+Math.cbrt(inputs.tank/15000)*95)+"px"}} role="img" aria-label={result.monthly[month].month+" modeled closing storage "+fmt(storage)+" litres"}><div className="big-tank-lid"/><div className="big-tank-water" style={{height:level+"%"}}/><div className="big-tank-ribs"><i/><i/><i/><i/></div><strong>{fmt(storage)}<small>litres stored</small></strong></div><span>{result.monthly[month].month} · {level.toFixed(0)}% full at month end</span><p>The water level comes from the simulation. A larger tank can hold more without filling completely.</p></div>
 </section>;
}
