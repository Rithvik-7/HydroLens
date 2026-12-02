"use client";
import { Sun, Landmark } from "lucide-react";
import { NumberField } from "./planner-panels";
import { money, percent, paybackLabel, resultLabel, recoveryAmount, recoverySummary, type CashFlow } from "@/lib/finance";
import { hybridReturn, SOLAR_GUIDELINES, type SolarReturn, type SupportMode, type SolarFinanceInputs } from "@/lib/solar-finance";
import "./solar-finance.css";

type SummaryProps = { solar:SolarReturn; water:CashFlow; years:number; source:string; waterCoverage:number; onSolar:()=>void };
export function HybridFinanceSummary({solar,water,years,source,waterCoverage,onSolar}:SummaryProps){
 const combined=hybridReturn(water,solar);
 const conditional=solar.mode==="estimate"&&solar.support>0;
 return <section className="glass-panel hybrid-finance">
  <div><span>WATER + SOLAR</span><h2>Your household return</h2><p>{source}. {conditional?"Includes estimated PM Surya Ghar support if approved.":solar.support>0?"Includes your entered confirmed solar grant.":"Solar support excluded."}</p></div>
  <div className="hybrid-finance-values"><strong>{recoveryAmount(combined.net)}<small>{resultLabel(combined.net)} over {years} years</small></strong><p>Water · {recoverySummary(water.net)}<br/>Solar · {recoverySummary(solar.net)}</p></div>
  <dl className="hybrid-ledger">
   <div><dt>{combined.annual < 0 ? "First-year upkeep beyond savings" : "Year-one savings after upkeep"}</dt><dd>{recoveryAmount(combined.annual)}</dd></div>
   <div><dt>Combined payback</dt><dd>{paybackLabel(combined.payback)}</dd></div>
   <div><dt>Return on net investment</dt><dd>{combined.roi===null?"—":percent(combined.roi)}</dd></div>
   <div><dt>Net investment after support</dt><dd>{money(combined.upfront)}</dd></div>
   <div><dt>Non-drinking water demand supplied</dt><dd>{percent(waterCoverage)}</dd></div>
   <div><dt>Electricity demand supplied on site</dt><dd>{solar.coverage===null?"No demand entered":percent(solar.coverage)}</dd></div>
  </dl>
  <small>Net return includes installation, upkeep and the selected support. {conditional&&<>Without the estimated solar subsidy, the {years}-year outlook is {recoverySummary(combined.net-solar.support).toLowerCase()}. </>}The starting solar budget includes a raised-frame allowance. Battery and additional civil work require a quote. Export income, financing and replacements are excluded.</small>
  <div><button className="workspace-inline-action" onClick={onSolar}>Review solar sizing and sunlight</button></div>
 </section>;
}

type SolarProps = { result:SolarReturn; years:number; inputs:SolarFinanceInputs; update:(patch:Partial<SolarFinanceInputs>)=>void; source:string; region:string };
export function SolarFinance({result,years,inputs,update,source,region}:SolarProps){
 const max=Math.max(1,...result.timeline.map(x=>Math.abs(x.balance)));
 const conditional=result.mode==="estimate"&&result.support>0;
 return <>
 <section className="glass-panel solar-money"><div className="solar-money-head"><div><span><Sun size={17}/>SOLAR FINANCE</span><h2>What the array pays back</h2><p>{source}. {conditional?"Projection assumes subsidy approval.":"Projection uses your selected support."}</p></div><strong>{recoveryAmount(result.net)}<small>{resultLabel(result.net)} over {years} years</small></strong></div>
  <div className="solar-money-stats"><div><span>Installed price before support</span><strong>{money(result.installation)}</strong></div><div><span>{conditional?"Subsidy if approved":"Solar support applied"}</span><strong>{money(result.support)}</strong></div><div><span>Cost after support</span><strong>{money(result.upfront)}</strong></div><div><span>{result.annual < 0 ? "First-year upkeep beyond savings" : "Year-one savings after upkeep"}</span><strong>{recoveryAmount(result.annual)}</strong></div></div>
  <p>{Math.round(result.used).toLocaleString("en-IN")} kWh/year displaces purchased electricity. Simple payback is {paybackLabel(result.payback).toLowerCase()} within this projection.</p>
   <div className="solar-money-chart"><div className="solar-money-chart-head"><span>Solar cash balance</span><strong>{money(result.net)}</strong></div><svg viewBox="0 0 1000 170" preserveAspectRatio="none" role="img" aria-label={"Solar cash balance from "+money(-result.upfront)+" initially to "+money(result.net)+" after "+years+" years"}><line x1="0" x2="1000" y1="85" y2="85" stroke="#9fcabb55" strokeDasharray="5 5"/><polyline fill="none" stroke="#e6d38e" strokeWidth="3" vectorEffect="non-scaling-stroke" points={result.timeline.map(p=>(p.year/years*1000)+","+(85-p.balance/max*75)).join(" ")}/></svg><div><span>Installation</span><span>{years} years</span></div></div>
  <details className="solar-money-settings"><summary>Solar costs and assumptions</summary><div className="finance-fields">
   <NumberField label="Solar installation and canopy" value={result.installation} min={0} max={100000000} unit="₹" onChange={installation=>update({installation})}/>
   <NumberField label="Annual solar upkeep" value={inputs.maintenance} min={0} max={1000000} unit="₹/year" onChange={maintenance=>update({maintenance})}/>
   <NumberField label="Electricity price" value={inputs.electricityRate} min={0} max={1000} step={.1} unit="₹/kWh" onChange={electricityRate=>update({electricityRate})}/>
   <NumberField label="Generation used instead of paid electricity" value={inputs.selfUse} min={0} max={100} unit="%" onChange={selfUse=>update({selfUse})}/>
  </div><p className="finance-help">The starting PV budget is {money(result.pvBudget)}, based on the published MNRE benchmark tiers, with the additional-kW rate extrapolated above 3 kWp. We add an illustrative {money(result.canopyAllowance)} for a raised structure (₹10,000/kWp). Replace the total with an installer’s gross quote for your site and any battery.</p>{inputs.installation!==undefined&&<button className="workspace-inline-action" onClick={()=>update({installation:undefined})}>Use starting budget</button>}</details>
  <p className="finance-help">Annual paid electricity displaced is capped at your annual demand. The estimate reduces solar production by 0.5% each year and holds tariffs and upkeep constant. It excludes electricity export, financing and replacement costs. A share entered here is an assumption, not a measured self-consumption rate.</p>
 </section>
 <section className="glass-panel solar-money solar-scheme"><div className="workspace-section-heading"><Landmark size={21}/><h2>Solar scheme guidance</h2></div><h3>PM Surya Ghar · household rooftop solar</h3>
 <p>{result.knownRegion?<>For a new individual household installation in {region||"the selected region"}, the {result.special?"special-category":"standard"} rate is {money(result.special?33000:30000)}/kWp for the first 2 kWp and {money(result.special?19800:18000)}/kWp for the next 1 kWp. The household cap is {money(result.special?85800:78000)}.</>:"Choose a recognised Indian state or union territory to estimate the household subsidy."}</p>
 <label className="solar-support-choice"><span>Solar support in my projection</span><select value={result.mode} onChange={e=>update({supportMode:e.currentTarget.value as SupportMode})}>
 {result.residential&&<option value="estimate">Estimate for my new individual residential connection</option>}
 <option value="none">Compare without solar support</option><option value="confirmed">Use my confirmed grant amount</option></select></label>
 {result.mode==="confirmed"&&<NumberField label="Confirmed total solar grant" value={inputs.grant} min={0} max={100000000} unit="₹" onChange={grant=>update({grant})}/>}
 <p>{result.residential?"The estimate assumes a new installation on an individual grid-connected residential meter with domestically manufactured cells and modules. Submit through the national portal and confirm the installation with your DISCOM. The subsidy is normally paid after commissioning.":"Check the location and connection type before applying. Schools and commercial connections do not qualify for household assistance."}</p>
 <p className="finance-help">Assistance follows the installed DC module capacity. Housing-society common meters, prior subsidised capacity and extensions have separate rules. In that case choose no support until you have an approved total. State incentives can be included in a confirmed total once.</p>
 <div className="solar-scheme-links"><a href="https://pmsuryaghar.gov.in/" target="_blank" rel="noreferrer">Check eligibility and apply</a><a href={SOLAR_GUIDELINES} target="_blank" rel="noreferrer">MNRE eligibility and rates</a></div>
 </section></>;
}
