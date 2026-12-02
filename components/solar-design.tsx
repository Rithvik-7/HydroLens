"use client";
import { useEffect, useRef, useState } from "react";
import { Sun, CloudRain, Droplets, Zap } from "lucide-react";
import { NumberField } from "./planner-panels";
import { CanopyScene } from "./canopy-scene";
import { solarArray, solarOutput, startingGeneration } from "@/lib/solar-plan";
import { PLANNING_RUNOFF } from "@/lib/hydrology";
import { getSolarHistory, type SolarHistory } from "@/lib/solar-history";
import type { RoofProfile } from "@/lib/roof-profile";
import type { PlanningLocation } from "@/lib/weather";
import "./solar-canopy-planner.css";

const directions = ["South","South-east","South-west","East","West","North"];
const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
type Props = {area:number;rainfall:number;profile:RoofProfile;update:(patch:Partial<RoofProfile>)=>void;location:PlanningLocation;onHistory:(data:SolarHistory,key:string)=>void;initialHistory:SolarHistory|null};
export function SolarDesign({area,rainfall,profile,update,location,onHistory,initialHistory}:Props) {
 const [years,setYears]=useState<10|20>(initialHistory?.annual.length===20?20:10),[history,setHistory]=useState<SolarHistory|null>(initialHistory),[status,setStatus]=useState<"idle"|"loading"|"failed"|"ready">(initialHistory?"ready":"idle"),[error,setError]=useState(""),[mode,setMode]=useState<"sun"|"rain">("sun");
 const request=useRef<AbortController|null>(null);
 const tilt=profile.solarTilt??15,direction=profile.solarDirection??"South",demand=profile.monthlyElectricity??250,watts=profile.panelWatts??400,moduleArea=profile.panelArea??2,shade=profile.solarShade??10;
 const {panels:count,kwp,footprint}=solarArray(area,profile);
 const projected=moduleArea*Math.cos(tilt*Math.PI/180),maxPanels=solarArray(area,{...profile,solarArea:area}).panels;
 const available=Math.min(area,Math.max(0,profile.solarArea??footprint));
 const generation=solarOutput(history,area,profile);
 const annualYield=history&&history.annual.length?history.annual.reduce((a,b)=>a+b,0)/history.annual.length*(1-shade/100):null;
 const suggested=annualYield&&demand?Math.ceil(demand*12/(annualYield*watts/1000)):null;
 const ratio=generation!==null&&demand>0?generation/(demand*12)*100:null;
 const previousConfig=useRef([location.latitude,location.longitude,tilt,direction,years].join("|"));
 useEffect(()=>{
  const config=[location.latitude,location.longitude,tilt,direction,years].join("|");
  if(config!==previousConfig.current){request.current?.abort();setHistory(null);setStatus("idle");setError("");previousConfig.current=config;}
  return()=>request.current?.abort();
 },[location.latitude,location.longitude,tilt,direction,years]);
 async function load(){
  request.current?.abort();const controller=new AbortController();request.current=controller;setStatus("loading");setError("");
  try{const result=await getSolarHistory(location,years,tilt,direction,controller.signal);if(!controller.signal.aborted){setHistory(result);onHistory(result,[location.latitude,location.longitude,tilt,direction].join("|"));setStatus("ready");}}
  catch(cause){if(!controller.signal.aborted){setError(cause instanceof Error?cause.message:"Could not load solar history.");setStatus("failed");}}
 }
 return <div className="solar-planner">
  <section className="glass-panel canopy-hero">
   <div className="canopy-heading"><span className="canopy-badge"><Sun size={17}/>One roof. Two harvests.</span><h2>Design for sun and rain.</h2><p>A raised solar canopy creates a sheltered space and directs rain toward your tank.</p>
    <div className="canopy-mode" role="group" aria-label="Canopy view"><button aria-pressed={mode==="sun"} onClick={()=>setMode("sun")}><Sun size={16}/>Sun</button><button aria-pressed={mode==="rain"} onClick={()=>setMode("rain")}><CloudRain size={16}/>Rain</button></div>
   </div>
   <CanopyScene mode={mode}/>
   <div className="canopy-results"><div><Sun size={19}/><span>Solar array<strong>{count} panels · {kwp.toFixed(1)} kWp</strong></span></div><div><Zap size={19}/><span>Estimated generation {history?"· historical":"· illustrative"}<strong>{Math.round(generation??startingGeneration(kwp,profile)).toLocaleString("en-IN")+" kWh / year"}</strong></span></div><div><Droplets size={19}/><span>Rain from panels alone<strong>{Math.round(footprint*rainfall*PLANNING_RUNOFF).toLocaleString("en-IN")} L / year</strong></span></div><div><span>Canopy footprint<strong>{footprint.toFixed(1)} m²</strong></span></div></div>
  </section>
  <div className="canopy-config">
   <section className="glass-panel canopy-controls"><header><span><Sun size={19}/></span><div><h2>Set your footprint</h2><p>{area.toLocaleString("en-IN")} m² usable roof area in {location.name}.</p></div></header>
    <NumberField label="Area available for panels" min={0} max={area} step={.1} value={available} unit="m²" onChange={solarArea=>update({solarArea})}/>
    <p className="canopy-note">{profile.solarArea===undefined?"Sized to your monthly bill using an illustrative annual solar yield and your shade setting.":"Using your chosen panel area."} Your remaining roof can still collect rain.</p>
    {profile.solarArea!==undefined&&<button className="button secondary" onClick={()=>update({solarArea:undefined})}>Size panels to my bill</button>}
    <NumberField label="Electricity used per month" min={0} max={100000} value={demand} unit="kWh" onChange={monthlyElectricity=>update({monthlyElectricity})}/>
    <details className="canopy-details"><summary>Orientation, shade and panel specifications</summary>
    <label className="canopy-select">Panel direction<select value={direction} onChange={e=>update({solarDirection:e.currentTarget.value})}>{directions.map(x=><option key={x}>{x}</option>)}</select></label>
    <NumberField label="Panel tilt from horizontal" min={0} max={60} value={tilt} unit="degrees" onChange={solarTilt=>update({solarTilt})}/>
    <NumberField label="Estimated additional shade loss" min={0} max={70} value={shade} unit="%" onChange={solarShade=>update({solarShade})}/>

     <NumberField label="Panel rating" min={100} max={1000} value={watts} unit="W" onChange={panelWatts=>update({panelWatts})}/>
     <NumberField label="Area per panel" min={.5} max={5} step={.1} value={moduleArea} unit="m²" onChange={panelArea=>update({panelArea})}/>
     <NumberField label="Clear height below canopy" min={2} max={5} step={.1} value={profile.canopyHeight??3} unit="m" onChange={canopyHeight=>update({canopyHeight})}/>
    </details><p className="canopy-note">Panel size and rating are editable examples. The starting yield is 1,200 kWh/kWp/year before additional shade. Load local history for a site-specific estimate. Spacing, access and columns can reduce the number that fits.</p>
   </section>
   <section className="glass-panel canopy-space"><h2>Explore sunlight in {location.name}</h2><p>Use historical solar radiation and temperature to estimate generation for your direction and tilt.</p>
    <div className="canopy-mode" role="group" aria-label="Years of solar history">{([10,20] as const).map(value=><button key={value} aria-pressed={years===value} onClick={()=>setYears(value)}>{value} years</button>)}</div>
    <button className="button primary solar-load" disabled={status==="loading"} onClick={()=>void load()}>{status==="loading"?"Loading solar history…":history?"Refresh solar history":"Analyze solar history"}</button>
    {status==="loading"&&<p role="status">Gathering hourly radiation and temperature. This can take a little time.</p>}{error&&<p role="status" className="inline-error">{error}</p>}
    {history&&<div className="solar-history"><p><strong>{Math.round(history.meanRadiation).toLocaleString("en-IN")} kWh/m²/year</strong> average tilted sunlight · <strong>{history.meanTemperature.toFixed(1)}°C</strong> average air temperature</p>
     <div className="chart-scroll-area" role="region" aria-label="Monthly solar generation chart" tabIndex={0}><div className="solar-bars" aria-label="Average monthly generation estimate">{history.monthly.map((value,i)=><div key={months[i]} title={months[i]+": "+Math.round(value*kwp*(1-shade/100))+" kWh"}><i style={{height:(value/Math.max(...history.monthly,1)*100)+"%"}}/><span>{months[i]}</span></div>)}</div></div><small className="chart-scroll-hint">Scroll the chart sideways to see every month.</small>
     <p><strong>{Math.round(annualYield??0).toLocaleString("en-IN")} kWh per kWp per year</strong> estimated after system and shade losses. Based on {history.startYear}–{history.endYear}.</p>
     <div className="solar-recommendation"><strong>{suggested===null?"Enter electricity demand for a suggestion":suggested+" panels to match annual usage"}</strong>{suggested!==null&&<><p>{suggested<=maxPanels?"This fits the entered area before layout allowances.":"Only "+maxPanels+" panels fit by area before layout allowances."} {ratio!==null&&"Your current design generates the equivalent of "+Math.round(ratio)+"% of annual demand."}</p><button className="button secondary" onClick={()=>update({solarArea:Math.min(maxPanels,suggested)*projected})}>Use suggested size</button></>}</div>
     <p className="canopy-note">Annual generation compared with annual demand is an energy comparison. Actual use depends on timing, batteries and grid arrangements.</p>
    </div>}<a className="solar-source" href="https://www.pib.gov.in/PressNoteDetails.aspx?ModuleId=3&amp;NoteId=152016" target="_blank" rel="noreferrer">Basis for the starting solar yield</a> · <a className="solar-source" href="https://open-meteo.com/en/docs/historical-weather-api" target="_blank" rel="noreferrer">Open-Meteo historical data</a>
   </section>
  </div>
  <p className="canopy-footnote">Planning estimate using historical modelled hourly tilted irradiance and air temperature. Assumes 14% system losses, a simple cell-temperature approximation and -0.4% power per °C above 25°C. Additional shading is entered separately. A site survey, detailed panel layout, inverter clipping and measured generation are outside this estimate. Panel runoff is one contribution. The Roof page adds exposed surfaces connected to the tank.</p>
 </div>;
}
