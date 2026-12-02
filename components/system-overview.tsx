"use client";
import { BatteryCharging, Droplets, Sun, Zap } from "lucide-react";
import { NumberField } from "./planner-panels";
import { CanopyScene } from "./canopy-scene";
import { batterySizing, solarArray } from "@/lib/solar-plan";
import type { RoofProfile } from "@/lib/roof-profile";
import "./system-overview.css";

type OverviewProps={area:number;roof:RoofProfile;water:number;coverage:number;tank:number;solar:number|null;solarSource:string;electricityUsed:number;onSolar:()=>void;onStorage:()=>void};
export function SystemOverview({area,roof,water,coverage,tank,solar,solarSource,electricityUsed,onSolar,onStorage}:OverviewProps){
 const array=solarArray(area,roof);
 const demand=roof.monthlyElectricity??250;
 const ratio=solar!==null&&demand>0?electricityUsed/(demand*12)*100:null;
 return <section className="system-overview" aria-label="Your combined solar and water plan">
  <div className="system-visual">
   <CanopyScene/>
   <div className="system-visual-copy"><span>YOUR HYDROLENS PLAN</span><h2>A brighter roof.<br/>A better water plan.</h2><p>Capture sunlight for electricity and guide rainwater to storage.</p></div>
   <div className="system-flow"><span><Sun size={17}/>Solar panels</span><span><Zap size={17}/>Home or battery</span><span><Droplets size={17}/>Water tank</span></div>
  </div>
  <div className="system-tiles">
   <article className="system-tile solar-tile"><div><Sun size={19}/><span>Solar generation</span></div><strong>{solar===null?"Analysis needed":Math.round(solar).toLocaleString("en-IN")+" kWh"}{solar!==null&&<small> / year</small>}</strong><p>{solarSource}</p><button onClick={onSolar}>{solar===null?"Analyze sunlight":"Adjust solar design"}</button></article>
   <article className="system-tile water-tile"><div><Droplets size={19}/><span>Rainwater supplied</span></div><strong>{Math.round(water).toLocaleString("en-IN")} <small>L / year</small></strong><p>{coverage.toFixed(0)}% of planned non-drinking water demand supplied</p><button onClick={onStorage}>Explore storage</button></article>
  </div>
  <div className="system-foot"><p>{ratio===null?"Enter electricity use and analyze sunlight to compare generation with annual demand.":Math.round(electricityUsed).toLocaleString("en-IN")+" of "+Math.round(demand*12).toLocaleString("en-IN")+" kWh/year supplied on site ("+Math.round(ratio)+"% of household electricity demand), using your assumed self-use share."}</p><p>{tank.toLocaleString("en-IN")} L water tank · {array.panels} solar panels</p></div>
 </section>;
}

export function BatteryPlanner({roof,update,solar}:{roof:RoofProfile;update:(patch:Partial<RoofProfile>)=>void;solar:number|null}){
 const load=roof.backupLoadKw??.5,hours=roof.backupHours??6;
 const recommended=batterySizing(load,hours,0).recommended;
 const modules=roof.batteryModules??Math.min(200,recommended);
 const sizing=batterySizing(load,hours,modules);
 const capped=recommended>200;
 return <section className="glass-panel battery-planner" aria-labelledby="battery-heading">
  <div className="battery-copy"><span className="battery-kicker"><BatteryCharging size={18}/>ELECTRICITY STORAGE</span><h2 id="battery-heading">Save sunshine for later.</h2><p>Size a battery around the appliances you want to run during an outage. This starts from their combined average load.</p>
   <div className="battery-fields"><NumberField label="Essential load during backup" value={load} min={0} max={100} step={.1} unit="kW" onChange={backupLoadKw=>update({backupLoadKw})}/><NumberField label="Backup time" value={hours} min={0} max={72} step={.5} unit="hours" onChange={backupHours=>update({backupHours})}/><NumberField label="Selected battery units" value={modules} min={0} max={200} unit="units" onChange={batteryModules=>update({batteryModules})}/></div>
   <p className="battery-note">Example essential load is 0.5 kW. Add the power of appliances you want to run together, then enter their typical combined demand.</p>
  </div>
  <div className="battery-display">
   <div className="battery-art" role="img" aria-label={sizing.usable+" kilowatt hours of selected usable capacity"}><div className="battery-terminal"/><div className="battery-face"><Zap size={38}/><strong>{sizing.usable.toLocaleString("en-IN")}<small>kWh usable</small></strong></div><div className="battery-level"><i style={{height:(modules?Math.min(100,Math.max(6,sizing.needed/sizing.usable*100)):0)+"%"}}/></div></div>
   <p>{modules} × 5 kWh usable units</p><strong>{sizing.backupHours===null?"Enter a load":!sizing.powerSufficient?"More output needed":sizing.backupHours.toFixed(1)+" hours"}<small> energy-based estimate from full charge</small></strong>
  </div>
  <div className="battery-answer"><div><span>Energy for your target</span><strong>{sizing.needed.toFixed(1)} kWh</strong></div><div><span>Suggested 5 kWh units</span><strong>{recommended.toLocaleString("en-IN")}</strong></div><div><span>Selected usable storage</span><strong>{sizing.usable.toLocaleString("en-IN")} kWh</strong></div><button className="button secondary" disabled={capped||modules===recommended} onClick={()=>update({batteryModules:recommended})}>{capped?"Target exceeds planner range":modules===recommended?"Suggested size selected":"Use suggested size"}</button></div>
  <div className="battery-explanation">{!sizing.powerSufficient&&<p className="inline-error" role="status">The selected batteries provide up to {sizing.maxLoadKw.toFixed(2)} kW combined continuous output, below your {load} kW load. Add units or reduce the load before using the runtime estimate.</p>}<p>Selected combined output: {sizing.maxLoadKw.toFixed(2)} kW. The suggestion considers both energy capacity and combined continuous output. Individual phase limits, inverter compatibility and appliance surges still need checking.</p><p>Example module: Enphase IQ Battery 5P with FlexPhase has 5 kWh of usable capacity. This is a sizing comparison, not a product recommendation or quote. <a href="https://enphase.com/en-in/download/iq-battery-5p-flexphase-data-sheet" target="_blank" rel="noreferrer">View manufacturer specifications</a></p>
  <p>Backup assumes a fully charged battery and a constant load. Actual runtime depends on inverter output, starting surges, reserves and conditions. An installer must check compatibility and backup power capability. {solar===null?"Analyze sunlight on the solar canopy page to see your generation estimate.":"Your estimated solar generation averages "+(solar/365).toFixed(1)+" kWh per day across the historical period. Daily output varies and may not fully recharge the battery."}</p></div>
 </section>;
}
