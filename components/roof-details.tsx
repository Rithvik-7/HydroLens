"use client";
import { Sun, Droplets } from "lucide-react";
import {NumberField} from "./planner-panels";
import {DEFAULT_ROOF,type RoofProfile} from "@/lib/roof-profile";
export function RoofDetails({profile=DEFAULT_ROOF,update,area,catchment}:{profile:RoofProfile;update:(patch:Partial<RoofProfile>)=>void;area:number;catchment:{panels:number;uncovered:number;total:number}}){
 const select=(key:keyof RoofProfile,label:string,options:string[])=><label className="field"><span>{label}</span><select value={String(profile[key])} onChange={e=>update({[key]:e.target.value})}>{options.map(v=><option key={v}>{v}</option>)}</select></label>;
 return <section className="glass-panel roof-details"><span className="workspace-kicker">THE SPACE BENEATH THE PANELS</span><h2>Make room for both.</h2><p>Choose how much of the roof drains to the tank. The panels collect rain above their footprint. Gutters can collect from the exposed roof too.</p>
 <div className="roof-area-summary"><div><Sun size={17}/><span>Space for panels<strong>{(area*(1-profile.obstructions/100)).toLocaleString(undefined,{maximumFractionDigits:1})} m²</strong></span></div><div><Droplets size={17}/><span>Connected rain catchment<strong>{catchment.total.toLocaleString(undefined,{maximumFractionDigits:1})} m²</strong></span></div></div>
 <div className="roof-details-grid">
 <NumberField label="Exposed roof draining to the tank" value={profile.connectedRoofPercent??100} min={0} max={100} unit="%" onChange={connectedRoofPercent=>update({connectedRoofPercent})}/>
 <p className="field-help">{catchment.panels.toFixed(1)} m² of panels + {catchment.uncovered.toFixed(1)} m² of connected exposed roof. Use 100% if the whole roof drains here, or 0% for panel gutters alone.</p>
 <NumberField label="Roof area to keep clear of panels" value={profile.obstructions} min={0} max={90} unit="%" onChange={obstructions=>update({obstructions})}/>
 <p className="field-help">Allow space for access, setbacks, equipment and anything you want to leave uncovered. Panel arrangement still needs a site check.</p>
 {select("use","What will the stored water supply?",["Garden and toilet flushing","Cleaning and washing","Garden only"])}
 </div><details><summary>Building details and collection assumptions</summary><div className="roof-details-grid">
 {select("building","Building type",["Independent home","Apartment / society","School / campus","Commercial"])}
 <NumberField label="Building floors" value={profile.floors} min={1} max={50} unit="floors" onChange={floors=>update({floors})}/></div>
 <p>A 20% allowance for collection losses is applied automatically. Each square metre is counted once. Areas reserved for access can still drain into a gutter. Tank capacity and demand are applied afterwards. This is an early design estimate.</p>
 </details></section>;
}
