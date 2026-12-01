"use client";
import {openDew} from "./dew-chat";
import type {PlanningInputs} from "@/lib/hydrology";
export function AIWaterAdvisor(props:{inputs:PlanningInputs;city:string;neighborhood:string;annualCollection:number;waterSupplied:number;overflow:number;demandMet:number;suggestedTank:number|null;rainfallLabel:string}){
 return <section className="glass-panel intelligence-hub">
 <h2>Meet Dew, your water companion.</h2><p>Rain, roofs, tanks, weather and costs. Ask in your language from any page.</p><button className="button primary" onClick={()=>openDew()}>Open Dew assistant</button>
 <div className="intelligence-cards">
 {[
 ["AI plan review","Get a personalized review of your roof, rainfall and storage assumptions.","Review my entire plan. Identify the three biggest uncertainties, and the next practical step for each."],
 ["AI climate explainer","Understand seasons and what your selected rainfall data means.","Explain the seasonal rainfall in my current plan and how this affects dry-month water supply. Identify the data source and limits."],
 ["AI tank coach","Understand capacity, overflow and household demand together.","Explain my selected tank capacity in everyday language. Compare it with the suggested size and tell me the tradeoffs."]
 ].map(([title,description,prompt])=><article key={title}><h3>{title}</h3><p>{description}</p><button className="button secondary" onClick={()=>openDew(prompt)}>Ask Dew</button></article>)}
 </div><small>Gemini explains the calculated plan. Rainfall and water-balance calculations remain available independently.</small>
 </section>;
}
