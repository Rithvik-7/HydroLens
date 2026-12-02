"use client";

import { Compass, Droplets, House, Leaf, Ruler, Sun } from "lucide-react";
import { NumberField } from "./planner-panels";
import type { RoofProfile } from "@/lib/roof-profile";
import "./solar-canopy-planner.css";

type Props={area:number;rainfall:number;profile:RoofProfile;update:(patch:Partial<RoofProfile>)=>void};
const orientations=["South","South-east","South-west","East","West","North"];
const INR=new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0});

export function SolarCanopyPlanner({area,rainfall,profile,update}:Props){
 const panelArea=Math.min(area,Math.max(0,profile.solarArea??Math.round(area*.7)));
 const remaining=Math.max(0,area-panelArea);
 const kwp=panelArea*.2;
 const orientationFactor=({"South":1,"South-east":.94,"South-west":.94,"East":.84,"West":.84,"North":.68} as Record<string,number>)[profile.solarDirection??"South"]??1;
 const yieldPerKwp=1300*orientationFactor*(1-(profile.solarShade??10)/100);
 const annualKwh=kwp*yieldPerKwp;
 const annualRunoff=panelArea*rainfall*.8;
 const annualValue=annualKwh*5;
 const share=area>0?panelArea/area*100:0;
 const amount=(field:string)=>({
  "panelArea":panelArea,
  "canopyHeight":profile.canopyHeight??3,
  "solarTilt":profile.solarTilt??10,
  "solarShade":profile.solarShade??10,
 } as Record<string,number>)[field]??0;
 return <div className="solar-planner">
  <section className="glass-panel canopy-hero">
   <div className="canopy-heading"><span className="canopy-badge"><Sun size={17}/>One roof. Two harvests.</span><h2>Power from the sun.<br/>Water from the rain.</h2><p>Plan a raised solar canopy that shades a space below while its panels send runoff to your rainwater tank.</p></div>
   <svg className="canopy-illustration" viewBox="0 0 660 340" role="img" aria-labelledby="canopy-title canopy-description">
    <title id="canopy-title">Planning sketch of a solar rainwater canopy</title><desc id="canopy-description">Angled solar panels shade a seating area. Gutters guide panel runoff into a filter and water tank.</desc>
    <defs><linearGradient id="canopy-sky" x2="0" y2="1"><stop stopColor="#153744"/><stop offset="1" stopColor="#23534e"/></linearGradient><linearGradient id="canopy-glass" x2="1" y2="1"><stop stopColor="#91d9cc"/><stop offset="1" stopColor="#428d91"/></linearGradient><linearGradient id="canopy-rain" x2="0" y2="1"><stop stopColor="#bbf4e6"/><stop offset="1" stopColor="#57bcd1"/></linearGradient></defs>
    <rect width="660" height="340" rx="20" fill="url(#canopy-sky)"/>
    <circle cx="520" cy="57" r="29" fill="#f3da97"/><circle cx="520" cy="57" r="43" fill="#ebd48b" opacity=".11"/>
    <path d="M68 237H587" stroke="#9ccdbd" strokeOpacity=".28"/>
    <path d="M177 142 440 76 481 128 213 194Z" fill="url(#canopy-glass)" stroke="#b6f1df" strokeWidth="4"/>
    <path d="m265 120 12 55M352 98l13 54M178 142l35 52m227-118 41 52M225 130l263-65M236 165l259-64" stroke="#193c48" strokeWidth="4"/>
    <path d="m211 193 270-66v12l-268 69Z" fill="#ddb981"/><path d="m481 139 0 112" stroke="#d7c39d" strokeWidth="10"/><path d="m214 206-31 43" stroke="#d7c39d" strokeWidth="9"/>
    <path d="m212 216 266-65" fill="none" stroke="#86dcdf" strokeWidth="5"/>
    <path d="M452 153v42q0 8 8 8h33v47" fill="none" stroke="#70ccce" strokeWidth="5" strokeDasharray="9 8"><animate attributeName="stroke-dashoffset" from="34" to="0" dur="1.3s" repeatCount="indefinite"/></path>
    <path d="M478 234q16-12 32 0v35q-16 10-32 0Z" fill="#39859a" stroke="#94e5d8" strokeWidth="3"/><path d="M482 254q12-7 24 0v12q-12 7-24 0Z" fill="#70d0da"/>
    <path d="M225 252h221" stroke="#9ac3ae" strokeWidth="2"/>
    <path d="M272 221v45m53-53v53m51-66v66" stroke="#6a9a83" strokeWidth="3"/><path d="M252 268q14-22 29 0Zm28 0q13-16 25 0Zm-37 0 47 0" fill="#569b75"/><path d="M369 254h40l-5 15h-30Z" fill="#c9aa83"/><path d="M371 245q6-12 12 0m6 0q6-12 12 0" fill="none" stroke="#84b983" strokeWidth="3"/>
    <g fill="#caefda" fontFamily="system-ui,sans-serif" fontSize="13"><text x="258" y="211">SHADED SEATING</text><text x="490" y="252">TANK</text><text x="450" y="125">GUTTER</text></g>
    <path d="M145 261v-60" stroke="#d2e6a6" strokeWidth="2"/><path d="m139 207 6-11 6 11" fill="#d2e6a6"/><text x="99" y="224" fill="#e1ebcd" fontSize="12" fontFamily="system-ui">CANOPY HEIGHT</text>
   </svg>
   <div className="canopy-results" aria-live="polite">
    <div><Sun size={19}/><span>Estimated solar size<strong>{kwp.toFixed(1)} kWp</strong></span></div>
    <div><Compass size={19}/><span>Estimated annual power<strong>{Math.round(annualKwh).toLocaleString("en-IN")} kWh</strong></span></div>
    <div><Droplets size={19}/><span>Panel rain runoff<strong>{Math.round(annualRunoff).toLocaleString("en-IN")} L/year</strong></span></div>
    <div><Leaf size={19}/><span>Canopy footprint<strong>{Math.round(panelArea)} m²</strong></span></div>
   </div>
  </section>
  <div className="canopy-config">
   <section className="glass-panel canopy-controls"><header><span><Ruler size={19}/></span><div><h2>Shape your canopy</h2><p>Your roof area in {profile.material.toLowerCase()} is {area.toLocaleString("en-IN")} m².</p></div></header>
    <NumberField label="Area covered by panels" min={0} max={area} step={1} value={amount("panelArea")} unit="m²" onChange={solarArea=>update({solarArea})}/>
    <label className="canopy-select">Panel direction<select value={profile.solarDirection??"South"} onChange={e=>update({solarDirection:e.currentTarget.value})}>{orientations.map(x=><option key={x}>{x}</option>)}</select></label>
    <NumberField label="Estimated shade loss" min={0} max={70} value={amount("solarShade")} unit="%" onChange={solarShade=>update({solarShade})}/>
    <NumberField label="Clear height beneath the canopy" min={2} max={5} step={.1} value={amount("canopyHeight")} unit="metres" onChange={canopyHeight=>update({canopyHeight})}/>
    <div className="canopy-progress"><span>Roof used for panels</span><strong>{Math.round(share)}%</strong><i><b style={{width:share+"%"}}/></i></div>
   </section>
   <section className="glass-panel canopy-space"><h2>A place to sit beneath</h2><div className="canopy-meter"><span style={{width:share+"%"}}/></div><p><strong>{Math.round(panelArea)} m²</strong> is the approximate canopy footprint. The available seating area depends on columns, access and the final layout.</p><p>{Math.round(remaining)} m² of the planned area remains outside the panel footprint.</p>
    <div className="canopy-credit"><strong>Illustrative energy credit</strong><span>{INR.format(Math.round(annualValue/100)*100)} / year at ₹5 per kWh</span><small>Example tariff only. Export credits, fixed charges, inverter losses and an installed-system quote are not included.</small></div>
    <p className="canopy-catch"><House size={17}/><span>The panel edges sit above the planting and seating area. Gutters divert the roof runoff through a first-flush separator and filter before the existing tank.</span></p>
   </section>
  </div>
  <p className="canopy-footnote">Illustrative planning model, not a PVWatts site simulation or structural design. Solar estimate assumes 0.2 kWp/m², 1,300 kWh/kWp/year at a south-facing reference, a simple direction and shade adjustment, and no roof-specific solar dataset. Panel runoff uses the same 80% planning runoff factor. Rainwater still needs appropriate filtration and water-quality checks.</p>
 </div>;
}
