"use client";
import {NumberField} from "./planner-panels";
import {DEFAULT_ROOF,type RoofProfile} from "@/lib/roof-profile";
export function RoofDetails({profile=DEFAULT_ROOF,update}:{profile:RoofProfile;update:(patch:Partial<RoofProfile>)=>void}){
 const select=(key:keyof RoofProfile,label:string,options:string[])=><label className="field"><span>{label}</span><select value={String(profile[key])} onChange={e=>update({[key]:e.target.value})}>{options.map(v=><option key={v}>{v}</option>)}</select></label>;
 return <section className="glass-panel roof-details"><h2>Tell us about your building</h2><p>These details help explain your design and estimate installation costs.</p><div className="roof-details-grid">
 {select("building","Building type",["Independent home","Apartment / society","School / campus","Commercial"])}
 {select("material","Roof surface",["Concrete","Metal","Tiles","Mixed"])}
 <NumberField label="Building floors" value={profile.floors} min={1} max={50} unit="floors" onChange={floors=>update({floors})}/>
 {select("gutter","Existing gutters",["All connected","Some gutters","No gutters"])}
 {select("use","Planned water use",["Garden and toilet flushing","Cleaning and washing","Garden only","Groundwater recharge"])}
 <NumberField label="Roof blocked by equipment or other surfaces" value={profile.obstructions} min={0} max={90} unit="%" onChange={obstructions=>update({obstructions})}/>
 </div><details><summary>How collection is estimated</summary><p>A fixed 80% planning runoff factor covers typical roof losses, following CGWB guidance. It is an assumption for early planning. The connected area excludes the blocked share you enter.</p><a href="https://cgwb.gov.in/cgwbpnm/public/uploads/documents/1739866191814353122file.pdf" target="_blank" rel="noreferrer">Read CGWB guidance</a></details></section>;
}
